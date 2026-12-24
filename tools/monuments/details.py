"""Relief et pièces propres à chaque monument. Une fonction par clé ; `auto` pour les bâtiments sans fonction.
Coordonnées de façade : u en mètres depuis la gauche, v = hauteur (y du jeu), lues sur les planches de voir.py."""
from monument import *
import soupe, redresse


# --- outils communs ---
def vitres(m, f, seuil=.5, w=-.25, plus=(), ferme=.22, simp=.09, amin=.35, zone=None, mat='verre', bleu=None, vit=None):
    """creuse les baies sombres d'une façade + couches données à la main (prioritaires) ; vit = image de vitrail posée à l'échelle dans les baies hautes"""
    z = f.union.buffer(-.12) if zone is None else zone
    pris = unary_union([r.poly for r in plus]) if plus else None
    p = [q for q in sombre(f, z, seuil, amin=amin, simp=simp, ferme=ferme, bleu=bleu) if q.area < 30 and q.area > .4 * q.minimum_rotated_rectangle.area]
    if pris is not None: p = [q for q in p if not q.intersects(pris)]
    p = [net(q) for q in p]; C = []
    for q in p:
        a, b, c, d = q.bounds
        if vit is not None and d - b > 1.1 and b > f.y0 + .9: C.append(R(q, w, mat='vitrail', img=vit, cadre=cadre_vitrail(q, vit)))
        elif mat == 'verre' and (im := menuiserie(m, f, q)): C.append(R(q, w, mat=im[1], img=im[0], cadre=(a, b, c, d)))
        else: C.append(R(q, w, mat=mat))
    if p or plus: m.sculpte(f, C + list(plus))


def menuiserie(m, f, q):
    """fenêtre ou porte dessinée au net pour une baie de taille courante (m.fenetres), à la place de la photo floue -> (image, matière) ou None. Teinte des bois : m.bois ; teinte des portes : relevée sur la photo"""
    if not getattr(m, 'fenetres', False): return None
    a, b, c, d = q.bounds; l, h = c - a, d - b
    if q.area < .8 * l * h or h < .75 * l: return None
    if b < f.y0 + .5 and .85 < l < 3.4 and 1.9 < h < 6.5:
        ph, M = f._ph; z = np.s_[max(0, int((f.y1 - d) / f._px)):int((f.y1 - b) / f._px), max(0, int(a / f._px)):int(c / f._px)]; t = ph[z][M[z] > 0]
        if len(t) < 8: return None
        t = np.median(t, 0)[::-1].astype(float); g = t.mean()
        if g < 34 or t.max() - t.min() < 9: return image_fenetre(m, 'porte_vitree', (74, 66, 58), 2, 3, .3), 'verre'
        t = np.clip(t * np.clip(96 / g, 1, 1.9), 30, 190); t = tuple(int(round(x / 22) * 22) for x in t); from outils import image_porte
        return image_porte(m, 'porte%d_%d_%d' % t, t, 2 if l > 1.35 else 1, 4), 'bois'
    if .5 < l < 2.5 and .7 < h < 5.2: n = int(np.clip(round(h / l * 2.1), 2, 7)); return image_fenetre(m, f'fenetre{n}', getattr(m, 'bois', (214, 210, 198)), 2 if l > .72 else 1, n), 'verre'
    return None


def cadre_vitrail(q, vit):
    """rectangle couvert par l'image de vitrail (40 px/m) pour garder son échelle"""
    a, b, c, d = q.bounds; h, w = pixels(vit).shape[:2]; k = max((c - a) / (w / 40), (d - b) / (h / 40), .55); u = (a + c) / 2; return (u - w / 80 * k, b, u + w / 80 * k, b + h / 40 * k)


def net(q):
    """une baie presque rectangulaire ou en plein cintre devient nette"""
    a, b, c, d = q.bounds; w = c - a; h = d - b; r = q.area / (w * h)
    if r > .84: return rect(a, b, c, d)
    if h > w * .9:
        for br in (0., .5, 1.1):
            r_ = w / 2; som = r_ if br == 0 else np.sqrt((r_ * (1 + br)) ** 2 - (r_ * br) ** 2)
            if h > som + .1:
                z = arc(a, b, c, d - som, 6, br)
                if z.symmetric_difference(q).area < .13 * q.area: return z
    return q


def copie(m, nom, f, u0, v0, u1, v1, px=.03):
    """prélève un morceau de façade pour le reposer ailleurs (à la place d'une affiche…)"""
    im, k = f.photo(px); a = im[max(0, int((f.y1 - v1) / px)):int((f.y1 - v0) / px), int(u0 / px):int(u1 / px)]; m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.copy()); return m.ech[nom]


def sans_rose(m, tmin=150, tmax=178, smin=95):
    """efface dans les photos les banderoles et logos roses"""
    import soupe
    for i in np.unique(m.s.T):
        if i < 0: continue
        im = pixels(i); h = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); k = ((h[..., 0] > tmin) & (h[..., 0] < tmax) & (h[..., 1] > smin) & (h[..., 2] > 90)).astype(np.uint8)
        k = cv2.morphologyEx(k, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(k, np.ones((9, 9), np.uint8)))
        im2 = im.copy()
        for x, y, w, hh, a in st[1:]:
            if a < 150: continue
            x0, y0 = max(0, x - 14), max(0, y - 14); z = im2[y0:y + hh + 14, x0:x + w + 14]; q = cv2.dilate(k[y0:y + hh + 14, x0:x + w + 14], np.ones((9, 9), np.uint8))
            if min(z.shape[:2]) < 12: continue
            d = (max(4, z.shape[1] // 3), max(4, z.shape[0] // 3)); pt = cv2.inpaint(cv2.resize(z, d, interpolation=cv2.INTER_AREA), (cv2.resize(q, d, interpolation=cv2.INTER_NEAREST) > 0).astype(np.uint8), 5, cv2.INPAINT_TELEA)
            pt = cv2.resize(pt, (z.shape[1], z.shape[0]), interpolation=cv2.INTER_CUBIC); z[q > 0] = pt[q > 0]
        soupe.retouche(i, im2)


def affiche(m, k):
    """affiche inventée : aplats de couleur, aucune marque"""
    nom = f'affiche{k}'
    if nom in m.ech: return m.ech[nom]
    r = np.random.default_rng(k + 5); c = [(52, 60, 150), (170, 110, 40), (60, 120, 70), (40, 40, 46)][k % 4]; a = np.full((192, 128, 3), c, np.uint8)
    for _ in range(5): cv2.circle(a, tuple(int(x) for x in r.integers(10, 120, 2) + (0, 30)), int(r.integers(10, 40)), tuple(int(x) for x in r.integers(60, 235, 3)), -1, cv2.LINE_AA)
    a[:14] = (228, 232, 236); a[-34:] = (228, 232, 236); cv2.putText(a, ['CONCERT', 'THEATRE', 'DANSE', 'OPERA'][k % 4], (10, 178), 0, .72, (30, 30, 30), 2, cv2.LINE_AA); cv2.rectangle(a, (0, 0), (127, 191), (40, 38, 36), 5)
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return m.ech[nom]


def autres(m, exclus=(), aire=30, **k):
    ex = {id(f) for f in exclus}
    for f in m.F:
        if id(f) in ex or f.aire < aire or f.L < 2.5: continue
        if m.s.K[f.idx].any() or (m.genre == 'batiment' and not m.cours and m.cour(f)): continue
        ann = (m.s.fid[f.idx] >= 100000).all(); fin = finesse(m, f); prop = ann and m.annexe_mode != 'photo' and not (m.cle == 'saint_jean' and f.L > 20)
        if m.annexe_mode == 'photo' and fin < 14 and (m.s.T[f.idx] >= 0).any():                # hors du centre, rien d'inventé : dessin net mesuré sur la photo quand elle est trop floue, sinon la photo elle-même
            if m.cle not in ANCIENS and f.L > 5 and f.y1 - f.y0 > 5: from ville3 import mesuree; mesuree(m, f)
            f.__dict__.pop('_ph', None); continue
        if (fin < 13 or prop) and f.L > 4 and f.y1 - f.y0 > (4.5 if ann else 7):
            ph = f.photo(.15); m_ = m.mur_auto if m.mur_auto is not None else None if (ph[0][ph[1] > 0].sum(1) > 40).any() and (m.s.T[f.idx] >= 0).any() else (198, 186, 162)
            c = np.median(ph[0][ph[1] > 0], 0)[::-1] if m_ is None else np.array(m_); g = c.mean(); c = (g + (c - g) * .8) * (190 / max(g, 90)) + np.array([5, 1, -8]) if m_ is None else c
            if m.cour(f): continue
            if prop: c = np.array((206, 196, 174.)); m_ = c
            ordonnance(m, f, m.uni(f'mur{f.idx[0]}' if m.mur_auto is None else 'mur', tuple(np.clip(c, 60, 215)), 5)); continue
        if (m.s.fid[f.idx] >= 100000).all(): annexe(m, f); f.__dict__.pop('_ph', None); continue
        vitres(m, f, **k); f.__dict__.pop('_ph', None)                              # photo redressée refermée


def annexe(m, f, bas=3.4):
    """mur photographié d'avion : bas (rue, passants, voitures) remplacé par la pierre du haut, fenêtres creusées"""
    H = f.y1 - f.y0; b = min(bas, H * .3); p = []
    nom = m.echantillon(f'an{f.idx[0]}', f, f.L * .1, f.y0 + H * .4, f.L * .9, f.y0 + H * .8)
    p.append(R(rect(0, f.y0, f.L, f.y0 + b), .06, tex=nom))
    vitres(m, f, .55, -.2, p, .3, .1, .5)


def image_fenetre(m, nom='fenetre', bois=(222, 218, 206), vantaux=2, carreaux=4, plein=0.):
    if nom in m.ech: return m.ech[nom]
    H, W = 288, 144 * vantaux // 2; r = np.random.default_rng(3); y = np.linspace(0, 1, H)[:, None, None]
    a = np.ones((H, W, 3)) * (np.array([66, 58, 50]) * (1 - y) + np.array([34, 32, 30]) * y); a += cv2.GaussianBlur(r.normal(0, 60, (H, W, 1)), (0, 0), 14)[..., None]
    w = W / vantaux; e = 7; b = np.array(bois[::-1], float)
    for i in range(vantaux):
        x0 = int(i * w); a[:, x0:x0 + e] = b; a[:, int(x0 + w) - e:int(x0 + w)] = b
        for j in range(1, carreaux): yy = int(H * j / carreaux); a[yy - 2:yy + 3, x0:int(x0 + w)] = b * .95
    a[:e + 3] = b; a[-e - 6:] = b * .9
    if plein: a[int(H * (1 - plein)):] = b * .85
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return m.ech[nom]


def finesse(m, f): return soupe.REDUIT * np.sqrt(atlas.aire2(m.s.U[f.idx]).sum() / max(f.aire, 1e-6))


def ordonnance(m, f, mur, pas=3.1, etage=4.1, rdc=4.8, l=1.15, h=2.25, arcade=True, attique=True, bandeaux=True, pierre=None, u0=.8, u1=None):
    """façade classique propre là où la photo d'avion ne vaut rien : mur teinté d'après la photo, vraies fenêtres, bandeaux et corniche"""
    fen = image_fenetre(m); vit = image_fenetre(m, 'vitrine', (52, 50, 46), 2, 2); g = pixels(m.ech[mur]).reshape(-1, 3).mean(0)[::-1]; pierre = pierre or m.uni('encadre' + mur, tuple(np.clip(g * .55 + np.array((214, 206, 188)) * .47, 0, 225)), 4); u1 = f.L - .8 if u1 is None else u1
    n = max(1, int(round((u1 - u0) / pas))); p = (u1 - u0) / n; ne = max(1, int(round((f.y1 - f.y0 - rdc - .6) / etage))); et = (f.y1 - f.y0 - rdc - .6) / ne; C = []; b = f.y0
    inn = f.union.buffer(-.25)
    for i in range(n):
        u = u0 + (i + .5) * p; d = min(p * .36, 1.25)
        q = arc(u - d, b + .1, u + d, b + rdc - 1.1 - d * .55, 6) if arcade else rect(u - d, b + .1, u + d, b + rdc - 1.2)
        if arcade is not None and f.union.contains(q.buffer(-.12)): C.append(R(q, -.35, img=vit, mat='verre', tex=pierre))
        for k in range(ne):
            v = b + rdc + k * et + .75; hh = min(h, et - 1.5) * (1. if k < ne - 1 or not attique else .72); q = rect(u - l / 2, v, u + l / 2, v + hh)
            if inn.contains(q): C.append(R(rect(u - l / 2 - .2, v - .18, u + l / 2 + .2, v + hh + .24), .07, [R(q, -.2, img=fen, mat='verre', tex=pierre)], tex=pierre))
    bas = [c for c in C if c.poly.bounds[3] < b + rdc]; C = [c for c in C if c.poly.bounds[3] >= b + rdc]
    for u in (0, f.L - .55): C.append(R(rect(u, b + rdc - .3, u + .55, f.y1), .05, tex=pierre, mat='taille'))
    m.sculpte(f, [R(f.union.buffer(.05), .002, C, tex=mur), R(rect(-.1, b - 1, f.L + .1, b + rdc - .35), .06, bas, tex=pierre, mat='taille')])
    if f.union.area > .8 * f.L * (f.y1 - f.y0):
        m.corniche(f, 0, f.L, f.y1 - .65, .65, .5, tex=pierre)
        if bandeaux: m.corniche(f, 0, f.L, b + rdc - .35, .35, .16, bandeau, tex=pierre)


def auto(m, aire=30, **k): autres(m, (), aire, **k)
def pont_auto(m): pass


def voussures(u0, u1, v0, vs, haut, U0, U1, HAUT, prof, n=5, enfants=(), w=0.):
    """portail gothique : arcs emboîtés de l'extérieur (majuscules) vers l'intérieur"""
    r = R(ogive(u0, v0, u1, vs, haut), w - prof, enfants)
    for i in range(n - 1, 0, -1):
        t = i / n; r = R(ogive(U0 + (u0 - U0) * t, v0, U1 + (u1 - U1) * t, vs, HAUT + (haut - HAUT) * t), w - prof * t, [r])
    return r


def pinacle(m, f, u, v, h, e=.22, w=.3, tex='pierre'):
    s = joint([boite(-e, 0, -e, e, h * .45, e), tour([(e * 1.35, h * .45), (e * 1.35, h * .5), (e * .95, h * .52), (e * .3, h * .93), (e * .5, h * .95), (e * .2, h)], 4, A=20.).bouge(roty(np.pi / 4))])
    m.ajoute(m.mappe(m.en_place(s, f, u, v, w), tex), L=1)


# ===================================================================== cathédrale Saint-Jean
def saint_jean(m):
    m.taille = 4096; m.dens_mur = 30; m.cell = 1024; m.cible = 208
    f = m.facade(294, L=29.2); m.echantillon('pierre', f, 6.8, 24.2, 11, 33); b = f.y0
    porte = lambda a, c, y: R(rect(a, b, c, y), -.35, mat='bois')
    # grand portail, portails latéraux, gâbles
    C = [R(poly((11.6, 9.2), (20.2, 9.2), (16, 21.6)), .42), R(poly((2.9, 9.2), (8.9, 9.2), (5.75, 15.9)), .32), R(poly((22.4, 9.2), (28.4, 9.2), (25.4, 15.9)), .32)]
    P = [voussures(13.7, 17.7, b, 6.9, 10.2, 11.45, 20.2, 13.9, 2.3, 6, [R(surbaisse(13.95, b, 17.35, 5.9, 6.75), -2.62, mat='bois')], .1),
         voussures(4.7, 7.3, b, 6.9, 9.2, 2.85, 8.75, 11.3, 1.7, 5, [R(rect(5.15, b, 7.0, 6.05), -1.98, [R(rect(5.2, b, 6.95, 4.55), -2.5)], mat='bois')], .1),
         voussures(23.5, 26, b, 6.9, 9.2, 22.4, 28.25, 11.3, 1.7, 5, [R(rect(23.6, b, 25.4, 6.05), -1.98, [R(rect(23.65, b, 25.35, 4.55), -2.5)], mat='bois')], .1)]
    # contreforts entre les portails
    K = [R(rect(8.95, b, 11.35, 16.1), .3, [R(rect(9.15, b, 11.2, 8.2), .62)]), R(rect(20.4, b, 22.3, 16.1), .3, [R(rect(20.6, b, 22.1, 8.2), .62)]), R(rect(0, b, 2.75, 16.1), .3, [R(rect(0, b, 2.6, 8.2), .62)]), R(rect(28.45, b, 29.4, 16.1), .3)]
    # galerie d'arcatures
    A = [R(q, -.38) for q in sombre(f, rect(.1, 16.35, 29.1, 19.75), .62, amin=.35, simp=.06, ferme=.12)]
    arm = [R(rect(11.75, 16.3, 13.5, 18.8), .22), R(rect(18.4, 16.3, 20.2, 18.8), .22)]
    # rosace
    ros = [R(q, -.98, mat='verre') for q in sombre(f, rond(15.68, 28.25, 3.5), .3, px=.03, amin=.03, simp=.045, ouvre=0, ref=230, bleu=-6)]
    G = [R(rond(15.68, 28.25, 4.25, 40), .1, [R(rond(15.68, 28.25, 3.95, 40), -.3, [R(rond(15.68, 28.25, 3.55, 40), -.7, ros)])])]
    H = [R(rect(3.5, 25.5, 6.9, 30.2), .35, [R(rond(5.15, 27.2, 1.22, 28), .28)]), R(poly((3.5, 30.1), (4.1, 33.8), (4.7, 31), (5.2, 31), (5.9, 33.8), (6.7, 30.1)), .3),
         R(rect(23.8, 24.4, 27.3, 29.3), .22, [R(q, -.1) for q in sombre(f, rect(24, 25.7, 27.1, 28.4), .6, amin=.2, simp=.07)]), R(poly((23.7, 29.3), (24.7, 34), (25.45, 30), (26.4, 34), (27.4, 29.3)), .45)]
    # tours : baies des cloches, contreforts d'angle
    T = [R(q.poly, -.55, [R(z, -.95, mat='verre') for z in sombre(f, q.poly, .5, amin=.08, simp=.06, ferme=.18)]) for q in (R(ogive(4.7, 35.9, 6.65, 38.9, 40.3), 0), R(ogive(23.85, 35.9, 25.8, 38.9, 40.3), 0))]
    S = [R(rect(0, 21.8, 2.9, 34), .28), R(rect(27.4, 21.8, 29.4, 28), .28), R(rect(0, 35.8, 2.4, 42.7), .22), R(rect(8.3, 35.8, 9.1, 42.7), .3), R(rect(21.6, 35.8, 22.3, 42.7), .3)]
    m.sculpte(f, K + A + arm + S + G + H + T + C + P)
    # galeries et bandeaux saillants
    for u0, u1, v, h, e in ((0, 29.2, 15.85, .32, .22), (0, 29.2, 19.95, .75, .62), (3, 28, 34.0, .5, .5), (2.9, 7.5, 23.7, .25, .25), (23.2, 27.8, 23.7, .25, .25), (3.4, 7, 30.0, .28, .55)):
        m.corniche(f, u0, u1, v, h, e, corniche_classique)
    par = lambda u0, u1, v0, v1, w: m.ajoute(m.projette(joint([m.en_place(boite(u0 - u0, 0, -.12, u1 - u0, v1 - v0, .12), f, u0, v0, w)]), f), L=1)
    par(0, 29.2, 20.7, 21.75, .55); par(3, 28, 34.5, 35.35, .42)
    for u in (0.6, 2.5, 8.8, 11, 20.8, 22.2, 28.4): pinacle(m, f, u, 21.7, 3.4, .17, .5)
    # arêtes des gâbles, croix
    for a, c, d in ((11.6, 20.2, 21.7),): 
        m.rampant(f, (a, 9.2), (15.95, d), .28, .2, .42); m.rampant(f, (c, 9.2), (15.95, d), .28, .2, .42)
    for a, c in ((2.9, 5.75), (22.4, 25.4)): m.rampant(f, (a, 9.2), (c, 15.95), .22, .16, .32); m.rampant(f, (a + 5.95, 9.2), (c, 15.95), .22, .16, .32)
    m.ajoute(m.mappe(m.en_place(croix(1.7, .5, .09), f, 15.95, 21.8, .5), 'pierre'), L=1)
    # marches du parvis
    d = f.n[[0, 2]]
    m.ajoute(m.mappe(marches(f.p3([-.3, 0], .7)[[0, 2]], f.p3([f.L + .3, 0], .7)[[0, 2]], d, 3, .15, .36, b - .15), 'pierre'), L=1)
    autres(m, [f], 26, seuil=.5, ferme=.3, simp=.11, amin=.5, w=-.45)
    # tuiles creuses sur la nef, cuivre sur le chevet : photo gardée


def ceinture(m, pts, y, h, e, profil=corniche_classique, tex=None, F=None, L=0):
    """moulure fermée autour d'un contour convexe (xz) ; photo projetée face par face si F est donné"""
    from shapely.geometry import MultiPoint
    c = np.array(MultiPoint(np.asarray(pts)).convex_hull.simplify(.15).exterior.coords)[:-1]
    a = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1])
    if a > 0: c = c[::-1]                                                             # saillie vers l'extérieur
    s = moulure(np.c_[c[:, 0], np.full(len(c), y), c[:, 1]], profil(h, e), ferme=True)
    if F:
        n = s.normales(); P = s.centres(); d = np.array([[np.hypot(*(p - f.centre)[[0, 2]]) for f in F] for p in P]); k = d.argmin(1); L_ = []
        for i, f in enumerate(F):
            if (k == i).any(): L_.append(m.projette(s.prend(k == i), f))
        s = joint(L_)
    else: m.mappe(s, tex)
    return m.ajoute(s, L=L)


def statue(m, tex, pos, h, az, mat, ep, pas=.07, seuil=235, L=2, base=None):
    """statue gonflée depuis une image détourée de la maquette"""
    i = [j for j, p in enumerate(IMGS) if p.endswith(tex)][0]; im = pixels(i); k = m.s.T == i; m.retire(k)
    s = gonfle(im, m.bute(im, seuil), h, ep, pas, .5); s.T[:] = i
    a = np.radians(180 - az); return m.ajoute(s.bouge(roty(a), pos), mat, L=L)


# ===================================================================== Fourvière
def fourviere(m):
    m.taille = 4096; m.dens_mur = 27; m.cell = 1024; m.cible = 214; m.nuit = dict(bas=(1.0, .74, .42), haut=(.42, .6, 1.0), force=1.25)
    f = m.facade(275, -789, -487, y=145); g = m.facade(275, -787, -486, y=138, i=0) if False else sorted([q for q in m.F if abs(q.az - 275) < 3 and abs(q.L - 18.1) < .6], key=lambda q: q.y1)[0]
    m.echantillon('pierre', m.F[0], 7, 125, 15, 129.5)
    s = m.s; n = s.normales(); c = s.centres()
    m.escalier((n[:, 1] > .5) & (n[:, 1] < .82) & (c[:, 1] < 131.2) & (c[:, 0] < -788) & (s.ty != 'R'), tex='pierre')
    # façade : tympan, frises, loggia aux anges
    car = [2.3, 4.15, 6.05, 7.95, 9.75, 11.6, 13.4, 15.3]; b = [.85] + car + [16.95]
    log = [R(surbaisse(b[i] + (.42 if i else .1), 148.35, b[i + 1] - (.42 if i < 8 else .1), 151.0, 151.75), -.95) for i in range(9)]
    m.sculpte(f, log + [R(rect(-.1, 144.9, 18.3, 145.0), 0)])
    m.bosse(f, poly((1.1, 155.1), (17.2, 155.1), (17.2, 155.6), (9.2, 159.5), (1.1, 155.9)), .5, .11)
    for u in car: m.bosse(f, rect(u - .42, 148.3, u + .42, 151.8), .42, .09)
    m.bosse(f, rect(.1, 152.35, 17.9, 154.0), .16, .13); m.bosse(f, rect(.1, 145.5, 17.9, 147.5), .22, .13)
    for v, h, e in ((147.6, .55, .4), (151.9, .4, .3), (154.05, .75, .55)): m.corniche(f, -.1, 18.3, v, h, e)
    m.rampant(f, (-.15, 156.05), (9.05, 159.95), .6, .55, 0); m.rampant(f, (18.3, 156.05), (9.05, 159.95), .6, .55, 0)
    m.ajoute(m.mappe(m.en_place(croix(1.6, .5, .1), f, 9.05, 160.5, .1), 'pierre'), L=1)
    # fond du porche
    m.sculpte(g, [R(rect(8.0, g.y0, 10.15, 135.0), -.45, mat='bois'), R(rect(7.5, g.y0, 10.7, 135.6), .22, [R(rect(8.0, g.y0, 10.15, 135.0), -.45, mat='bois')])] if False else [R(rect(8.0, g.y0, 10.15, 135.0), -.45, mat='bois')])
    m.bosse(g, rect(.2, 135.5, 6.1, 137.2), .22, .12); m.bosse(g, rect(12, 135.5, 17.8, 137.2), .22, .12); m.bosse(g, rect(8.2, 135.7, 9.8, 138.4), .45, .1)
    for u in (3.9, 9.05, 14.2): m.bosse(g, rond(u, 141.6, .85), .22, .1)
    m.corniche(g, .1, 17.9, 134.7, .6, .25); 
    # murs latéraux de la nef
    for q, pas in ((m.F[0], (2.2, 18.75, 35.3)), (m.F[1], (2.3, 12.9 + .0, 29.5, 46.1))):
        fen = [x + 8.45 for x in pas if x + 8.45 < q.L - 3] if q is m.F[0] else [21.35, 37.95]; C = []
        for u in fen:
            baie = ogive(u - 3.55, 134.0, u + 3.85, 142.3, 147.6); vit = [R(z, -.75, mat='verre') for z in sombre(q, rect(u - 3.2, 134.2, u + 3.5, 147.3), .72, amin=.15, simp=.06, ferme=.12)]
            C.append(R(baie, -.42, vit))
        C += [R(rect(u - 2.5, 131.8, u + 2.5, 151.1), .38) for u in pas] + [R(rect(u - 2.4, q.y0, u + 2.5, 130.9), .3) for u in pas]
        m.sculpte(q, C)
        m.corniche(q, 0, q.L, 131.0, .85, .42); m.corniche(q, 0, q.L, 150.4, 1.5, .5, bandeau); m.corniche(q, 0, q.L, 152.6, .45, .75)
        for u in pas:   # consoles des contreforts
            m.ajoute(m.projette(m.en_place(joint([boite(-.42, 0, 0, .42, .7, .75), tour([(.4, .7), (.42, 3.2), (.7, 4.2), (.85, 5.0)], 8).bouge(t=(0, 0, .45))]), q, u, 147.3, .38), q))
    # tours : ceintures et couronnement ; crénelage
    from shapely.geometry import MultiPoint
    V = [q for q in m.F if q.y1 > 169 and 3 < q.L < 6.2 and q.y0 < 160]; cen = {}
    for q in V: cen.setdefault((q.centre[0] > -760, q.centre[2] > -482), []).append(q)
    for k, Q in cen.items():
        p = np.concatenate([s.P[q.idx].reshape(-1, 3) for q in Q]); hu = p[p[:, 1] > 158][:, [0, 2]]
        for y, h, e, pr in ((154.0, 1.1, .4, bandeau), (167.3, 1.0, .5, corniche_classique), (130.3, .9, .3, bandeau)): ceinture(m, hu, y, h, e, pr, F=Q, L=1)
        o = hu.mean(0); H_ = np.array(MultiPoint(hu).convex_hull.simplify(.15).exterior.coords)[:-1]
        for i in range(len(H_)):    # parapet ajouré
            a, b_ = H_[i], H_[(i + 1) % len(H_)]; l = np.linalg.norm(b_ - a)
            if l < 1: continue
            for t in np.arange(.5, int(l / .9)) / int(l / .9):
                x = a + (b_ - a) * t; m.ajoute(m.mappe(tour([(.24, 0), (.24, .7), (.3, .75), (.3, .95), (0, 1.25)], 6).bouge(t=(x[0], 170, x[1])), 'pierre'))
    # chevet : colonnes engagées entre les hautes baies
    ap = [q for q in m.F if 156 < q.y1 < 157 and q.y0 > 128 and q.L < 3.2 and q.centre[0] > -730]
    for q in ap: vitres(m, q, .62, -.6, (), .3, .08, .4)
    p = np.concatenate([s.P[q.idx].reshape(-1, 3) for q in ap])[:, [0, 2]]
    for y, h, e in ((153.6, .9, .45), (156.2, .5, .6), (128.9, .6, .3)): ceinture(m, p, y, h, e, F=ap, L=1)
    # la Vierge dorée et saint Michel, tournés vers la ville
    statue(m, '16_BT_8.jpg', (-758.4, 165.3, -452.6), 4.9, 95, 'or', .75, .07, 238); m.ajoute(m.mappe(tour([(.9, 0), (.9, .3), (.6, .4), (.55, .9)], 10).bouge(t=(-758.4, 164.5, -452.6)), 'pierre'), L=1)
    statue(m, '16_BT_10.jpg', (-721.5, 161.6, -480.1), 4.4, 95, 'bronze', .4, .07, 235)
    autres(m, [f, g, *ap], 18, seuil=.55, ferme=.2, simp=.09, w=-.3)


def fronton(m, f, u, d, v, h, e, w=0., arrondi=False, L=0, ep=.2, tex=None):
    """fronton de fenêtre en vraie géométrie : corniche + rampants ; d = demi-largeur"""
    s = m.en_place(boite(-d * .92, 0, 0, d * .92, ep * .3 + h * .55, e * .55), f, u, v, w); m.ajoute(m.mappe(s, tex) if tex else m.projette(s, f), L=L)
    m.corniche(f, u - d, u + d, v - ep, ep, e, w=w, tex=tex)
    if arrondi:
        t = np.linspace(-1, 1, 11); R_ = (d * d + h * h) / (2 * h); a = np.arcsin(d / R_) * t; q = np.stack([u + R_ * np.sin(a), v + h - R_ + R_ * np.cos(a)], 1)
        for i in range(10): m.rampant(f, q[i], q[i + 1], ep, e, w, tex=tex)
    else: m.rampant(f, (u - d, v - .02), (u, v + h), ep, e, w, tex=tex); m.rampant(f, (u + d, v - .02), (u, v + h), ep, e, w, tex=tex)


def cadre(p, w, enfants, e=.18, s=.1):
    """chambranle saillant autour d'une baie, puis la baie creusée"""
    return R(p.buffer(e, join_style=2), s, [R(p, w, enfants, mat='verre')])


def drapeau(m, pos, az, bandes, l=2.6, h=.95, incl=40):
    """hampe inclinée et drapeau à trois bandes verticales, tombant"""
    a = np.radians(180 - az); d = np.array([np.sin(a), 0, np.cos(a)]); k = np.radians(incl); q = d * np.cos(k) + UP * np.sin(k); pos = np.asarray(pos, float)
    m.ajoute(m.mappe(tube([pos, pos + q * l], .022, 6), 'fer'), 'fer')
    lat = np.cross(d, UP); S = []
    for i, c in enumerate(bandes):
        t = np.linspace(i / 3, (i + 1) / 3, 5); v = np.linspace(0, 1, 9)
        G = np.array([[pos + q * l * (.98 - .42 * b) - UP * (a_ * 1.25 + .05 * np.sin(b * 9)) + lat * (.10 * np.sin(a_ * 8 + b * 11) * (a_ + .15)) - d * a_ * .12 for b in v] for a_ in t])
        g = grille(G); g2 = g.copie(); g2.P = g2.P[:, ::-1]; S.append(m.mappe(joint([g, g2]), c))
    m.ajoute(joint(S), 'bois', L=1)


def tricolore(m):
    m.uni('bleu', (28, 48, 110), 1); m.uni('blanc', (226, 224, 216), 1); m.uni('rouge', (176, 32, 38), 1); m.uni('fer', (42, 42, 44), 1); m.uni('jaune', (230, 190, 40), 1)


# ===================================================================== Hôtel de Ville
def hdv_travees(m, f, cs, u0, u1, haut, large=1.9):
    """travées de l'Hôtel de Ville : baie en plein cintre au rez-de-chaussée, grande fenêtre à fronton à l'étage ; haut = dessus de l'entablement"""
    k = haut / 21.9 if haut < 21 else 1.; C = []; b = f.y0; d = large / 2
    n = dict(b0=4.35, b1=8.25, e0=13.05, e1=17.55, fr=18.25, fh=1.15, bd=10.9, co=20.65) if haut > 21 else dict(b0=4.3, b1=8.1, e0=12.05, e1=16.35, fr=17.0, fh=1.05, bd=10.1, co=19.1)
    for u in cs:
        C.append(R(arc(u - d - .55, n['b0'] - .35, u + d + .55, n['b1'] + .15), .1, [R(arc(u - d + .02, n['b0'], u + d - .02, n['b1']), -.34, mat='verre')]))
        C.append(R(rect(u - d - .3, n['e0'] - .1, u + d + .3, n['e1'] + .6), .14, [R(rect(u - d + .1, n['e0'], u + d - .1, n['e1']), -.32, mat='verre')]))
        C.append(R(rect(u - .75, 1.55, u + .75, 2.6), -.3)); fronton(m, f, u, d + .8, n['fr'], n['fh'], .52)
        m.corniche(f, u - d - .5, u + d + .5, n['b0'] - .45, .3, .28, bandeau)
    for a, c in zip(cs, cs[1:]):
        if c - a < 6.2: C.append(R(rond((a + c) / 2, n['b1'] + .75, .68, 20), .09))
    m.corniche(f, u0, u1, 2.95, .4, .16, bandeau); m.corniche(f, u0, u1, n['bd'], .9, .42); m.corniche(f, u0, u1, n['e0'] - .55, .4, .25, bandeau); m.corniche(f, u0, u1, n['co'] + .55, haut - n['co'] - .5, .62)
    return C


def hotel_de_ville(m):
    m.taille = 4096; m.dens_mur = 22; m.cell = 1024; m.cible = 200; tricolore(m); m.nuit = dict(bas=(1.0, .76, .48), haut=(1.0, .7, .42), force=1.1)
    f = m.facade(261, L=25.4); m.echantillon('pierre', f, 3.2, 14.6, 5.3, 17.5); fait = [f]
    # façade des Terreaux
    C = []
    for u in (2.1, 6.35, 19.95, 24.15): C.append(R(arc(u - 1.3, 4.3, u + 1.3, 8.4), .12, [R(arc(u - .85, 4.55, u + .85, 8.5), -.38, mat='verre')])); m.corniche(f, u - 1.45, u + 1.45, 4.2, .3, .3, bandeau)
    for u in (2.25, 6.4, 19.85, 24.1): C.append(R(rect(u - 1.05, 13.0, u + 1.05, 18.0), .14, [R(rect(u - .8, 13.1, u + .8, 17.35), -.32, mat='verre')])); fronton(m, f, u, 1.75, 18.45, 1.1, .55); m.bosse(f, rect(u - 1.6, 19.5, u + 1.6, 20.55), .35, .1)
    for u in (2.15, 6.35, 19.85, 24.1): C.append(R(surbaisse(u - 1.35, 22.7, u + 1.35, 24.5, 25.35), .16, [R(surbaisse(u - .68, 22.75, u + .68, 24.35, 24.8), -.3, mat='verre')])); 
    C += [R(rect(3.35, 13.5, 4.95, 14.75), .02, tex='pierre'), R(rect(21.75, 13.5, 23.1, 15.1), .02, tex='pierre'), R(rond(4.05, 9.4, .62, 20), .1), R(rond(22.15, 9.75, .62, 20), .1)]
    centre = [R(rect(12.0, 13.0, 14.7, 18.2), .3, [R(rect(12.3, 13.1, 14.35, 17.8), -.2, mat='verre')])]
    C.append(R(poly((8.25, f.y0), (17.45, f.y0), (17.45, 28), (14.4, 32), (11.4, 32), (8.25, 28)), .18, centre + [R(surbaisse(10.25, 23.9, 16.05, 28.6, 30.75), -.12)] + [R(rect(a, 13.4, b, 20.5), .36) for a, b in ((8.55, 9.9), (16.8, 17.4))]))
    m.sculpte(f, C)
    # porche en creux (vues de rue 2022) : fond de pierre, grande porte de noyer sculptée, deux colonnes de marbre rosé sur dés, seuil à trois marches
    from outils import image_porte
    g = [q for q in m.F if abs(q.az - 261) < 3 and abs(q.L - 7.28) < .3 and q.y1 < 11][0]; m.uni('marbre', (150, 118, 104), 7); m.uni('seuil', (150, 144, 134), 5); por = image_porte(m, 'porte', (66, 44, 34), 2, 4, 1); zg = g.union.buffer(.02); po, ca = rect(2.18, 3.35, 5.12, 8.55), rect(1.72, 3.35, 5.58, 9.0)
    m.sculpte(g, [R(ca, .10, [R(po, -.22, img=por, mat='bois', tex='pierre')], tex='pierre', mat='taille'), *[R(x, .0, tex='pierre', mat='taille') for x in polys(zg.difference(ca)) if x.area > .02]]); m.corniche(g, 1.55, 5.75, 8.95, .42, .34, tex='pierre'); m.bosse(g, rect(1.9, 9.45, 5.4, 10.05), .2, .08)
    m.ajoute(m.mappe(marches(g.p3([0, 0], .02)[[0, 2]], g.p3([g.L, 0], .02)[[0, 2]], g.n[[0, 2]], 3, .17, .3, 2.72), 'seuil'), L=1)
    for u in (10.75, 16.0): m.ajoute(m.mappe(m.en_place(boite(-.5, 0, -.5, .5, 1.05, .5), f, u, 2.68, -.62), 'pierre'), 'taille', L=2); m.ajoute(m.mappe(m.en_place(colonne(6.35, .36, 20, 'ionique'), f, u, 3.72, -.62), 'marbre'), L=1)
    m.bosse(f, poly((10.6, 24.0), (15.7, 24.0), (15.7, 29.4), (13.9, 30.1), (12.2, 30.1), (10.6, 28)), .75, .09, -.1)
    for a, b in ((8.75, 10.1), (16.4, 17.35)): m.bosse(f, rect(a, 24.2, b, 28.6), .45, .1, .18)
    fronton(m, f, 13.3, 2.3, 18.75, 1.1, .7, .3); m.bosse(f, rect(11.2, 19.6, 15.5, 20.6), .4, .1, .3)
    for a, b, w in ((0, 8.25, 0), (8.2, 17.5, .2), (17.45, 25.4, 0)):
        m.corniche(f, a, b, 20.75, .35, .18, bandeau, w); m.corniche(f, a, b, 21.85, .95, .75, w=w); m.corniche(f, a, b, 10.85, .75, .35, w=w); m.corniche(f, a, b, 3.05, .4, .16, bandeau, w)
        if w == 0: m.corniche(f, a, b, 26.05, 1.05, .6)
    # balcon doré
    for a, b, e in ((-.1, 8.3, .85), (8.1, 17.55, 1.15), (17.4, 25.5, .85)):
        m.ajoute(m.projette(m.en_place(boite(0, 0, 0, b - a, .32, e + .08), f, a, 11.55, 0), f), L=1)
        G = m.en_place(joint([boite(0, 0, -.05, b - a, 1.42, .0)]), f, a, 11.9, e); m.ajoute(m.projette(G, f), L=1)
    for u in (4.1, 13.35, 22.3):
        e = .95 if u != 13.35 else 1.25
        for k, (du, c) in enumerate(((-.35, ('bleu', 'blanc', 'rouge')), (.35, ('bleu', 'blanc', 'rouge')))): drapeau(m, f.p3([u + du, 13.2], e), f.az + (k * 2 - 1) * 14, c)
    # longues façades et cours
    A = [q for q in m.F if q.L > 80 and abs(q.az - 351) < 4][0]; B = [q for q in m.F if q.L > 80 and abs(q.az - 170) < 4][0]
    m.sculpte(A, hdv_travees(m, A, (9.9, 14.2, 18.5), 7.2, 21.2, 21.9) + hdv_travees(m, A, (24, 29.4, 34.7, 41.3, 46.6, 52.1, 58.7, 64, 69.3, 76.3, 81.5, 87), 21.3, 89.2, 20.3, 2.0) + hdv_travees(m, A, (92.1, 97.2, 102.2), 89.4, 105.8, 21.9))
    m.sculpte(B, hdv_travees(m, B, (3.55, 9.4, 15.2, 22.8, 28.75, 34.6, 42, 47.9, 53.9, 60.2, 66.2), 0, 68.2, 20.3, 2.2) + hdv_travees(m, B, (70.8, 75.2, 79.6), 68.4, 82.4, 21.7))
    fait += [A, B]
    for q in m.F:      # pavillons d'angle
        if abs(q.L - 17.5) < .3 and q.y1 > 26.5 and q.aire > 380:
            C = hdv_travees(m, q, (3.4, 8.75, 14.05), 0, 17.4, 21.9, 2.1)
            for u in (3.4, 8.8, 14.15): C.append(R(surbaisse(u - 1.5, 22.3, u + 1.5, 24.2, 25.0), .16, [R(surbaisse(u - .8, 22.35, u + .8, 23.9, 24.3), -.3, mat='verre')]))
            m.sculpte(q, C); m.corniche(q, 0, 17.4, 25.95, 1.1, .6); fait.append(q)
    for q in m.F:
        if abs(q.az - 260.5) < 2 and 11 < q.L < 12.2 and q.y1 > 26 and q.centre[0] < 156:
            C = hdv_travees(m, q, (3.05, 8.05), 0, q.L, 21.9, 2.0)
            for u in (3.1, 8.15): C.append(R(surbaisse(u - 1.5, 22.6, u + 1.5, 24.4, 25.3), .16, [R(surbaisse(u - .78, 22.7, u + .78, 24.2, 24.55), -.3, mat='verre')]))
            m.sculpte(q, C); m.corniche(q, 0, q.L, 25.95, 1.1, .6); fait.append(q)
    s = m.s; n = s.normales(); c = s.centres()
    m.escalier((n[:, 1] > .3) & (n[:, 1] < .97) & (c[:, 1] < 4) & (c[:, 0] < 165) & (s.aires() > .4), tex='seuil')
    autres(m, fait, 24, seuil=.6, ferme=.35, simp=.1, amin=.8, w=-.28)
    m.redresse.append(redresse.hotel_de_ville)


# ===================================================================== musée des Beaux-Arts
def beaux_arts(m):
    m.taille = 4096; m.cell = 1024; m.cible = 196; m.mur_auto = (205, 184, 142)
    auto(m, 22, seuil=.55, ferme=.35, simp=.1, amin=.7)


def balcon_rond(m, f, u, v, d, e, h=1.05, tex=None, F=None):
    """balcon en demi-ellipse : dalle, balustres, appui"""
    t = np.linspace(0, np.pi, 17); o = np.stack([d * np.cos(t), e * np.sin(t)], 1); L_ = []
    dalle = plaque(o, 0, .3); L_ += [dalle, plaque(o * .86, -.35, 0), plaque(o * .55, -.7, -.35)]
    G = np.array([[[x * k, y, z * k] for x, z in o] for k, y in ((.93, h), (1.02, h), (1.02, h + .16), (.93, h + .16), (.93, h))]); q = grille(G); L_.append(q); 
    if (q.normales()[:, 1] * (q.centres()[:, 1] - h - .08)).sum() < 0: q.P = q.P[:, ::-1]
    lon = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]; n = int(lon[-1] / .3); B = balustre(h - .3, .1, 7)
    for x in (np.arange(n) + .5) / n * lon[-1]: L_.append(B.bouge(t=(np.interp(x, lon, o[:, 0]) * .96, .3, np.interp(x, lon, o[:, 1]) * .96)))
    s = m.en_place(joint(L_), f, u, v); m.ajoute(m.mappe(s, tex) if tex else m.projette(s, f), L=0)
    b = m.en_place(plaque(o, -.2, h + .1), f, u, v); m.ajoute(m.mappe(b, tex) if tex else m.projette(b, f), K=1, L=2)


# ===================================================================== Opéra
def opera(m):
    m.taille = 4096; m.dens_mur = 24; m.cible = 205; m.nuit = dict(bas=(1.0, .7, .4), haut=(1.0, .14, .08), force=1.0)
    s = m.s; n = s.normales(); c = s.centres(); m.retire(s.T == [i for i, p in enumerate(IMGS) if p.endswith('45_BT_3.jpg')][0]); f = m.facade(259, L=27.2)
    m.echantillon('pierre', f, 0, 12.2, .9, 17); m.uni('zinc', (120, 126, 130), 4); m.uni('acier', (150, 154, 156), 3)
    i3 = [i for i, p in enumerate(IMGS) if p.endswith('45_BT_3.jpg')][0]; k = s.T == i3; P = c[k]; m.retire(k)
    im = pixels(i3).copy(); im[:130] = cv2.GaussianBlur(im, (0, 0), 7)[:130]; i4 = enregistre('muse', im); ok = cv2.cvtColor(pixels(i3), cv2.COLOR_BGR2GRAY)
    g = gonfle(im, m.bute(pixels(i3), 249), 3.3, .42, .075, .5); g.T[:] = i4
    from scipy.cluster.hierarchy import fcluster, linkage
    l = fcluster(linkage(P[:, [0, 2]], 'single'), 1.2, 'distance')
    for j in np.unique(l):
        q = P[l == j].mean(0); pos = (q[0], 23.0, q[2]); e = (-1 if j % 2 else 1); G = g.bouge(e=(e, 1, 1)); m.ajoute(G.bouge(roty(np.radians(180 - f.az)), pos), 'pierre', L=1)
        m.ajoute(m.mappe(boite(-.55, 0, -.45, .55, .45, .45).bouge(roty(np.radians(180 - f.az)), (q[0], 22.6, q[2])), 'pierre'), L=1)
    # sol au pied des arcades : laser 2023 (1,35 m, seuil à 1,90 m) ; trois marches logées dans les arcades, les piliers descendent jusqu'au sol (vues de rue 2023 et 2025)
    d = f.n[[0, 2]]; m.uni('marche', (188, 180, 166), 4); m.ajoute(m.mappe(marches(f.p3([-5.2, 0], -.9)[[0, 2]], f.p3([f.L + 5.2, 0], -.9)[[0, 2]], d, 3, .18, .35, 1.36), 'marche'), L=1); m.ajoute(m.mappe(m.en_place(boite(-5.2, 1.0, -1.45, f.L + 5.2, 1.9, -.9), f, 0, 0, 0), 'marche'), L=2)
    # voûte de verre de Nouvel : verre sombre, cerces et lisses
    v = (c[:, 1] > 23.3) & (n[:, 1] > -.2) & (np.abs(c[:, 1] - 23.2) > .2); plat = (n[:, 1] > .97) & (c[:, 1] < 24.5); s.T[plat] = m.ech['zinc']; s.U[plat] = s.U[plat] % 40 + 4
    voute = v & (s.aires() > .5) & (np.abs(n @ f.n) < .5); s.M[voute & ~plat] = IDM['verre']
    pg = [q for q in m.F if abs(q.az - f.az) < 4 and q.y0 > 22.5 and q.L > 30][0]; pd = [q for q in m.F if abs(q.az - f.az + 180) % 360 < 4 and q.y0 > 22.5 and q.L > 30][0]
    m.s.M[pg.idx] = IDM['verre']; m.s.M[pd.idx] = IDM['verre']; sg = m.sculpte(pg, [R(pg.union.buffer(.1), .001, mat='verre')])
    p = s.P[voute].reshape(-1, 3); x = p @ f.a; y = p[:, 1]; z = p @ f.n; o = np.argsort(x); b = np.linspace(x.min(), x.max(), 25); hau = np.array([y[(x > a - .8) & (x < a + .8)].max() if ((x > a - .8) & (x < a + .8)).any() else np.nan for a in b]); ok = ~np.isnan(hau); hau = np.interp(b, b[ok], hau[ok])
    r = (x.max() - x.min()) / 2; xc = (x.max() + x.min()) / 2; ym = y.max(); y0 = 23.2; t = np.linspace(.02, np.pi - .02, 33); H = ym - y0; k2 = np.cos(t)
    arcp = np.stack([xc + r * k2, y0 + H * np.sin(t) ** .92], 1)
    for i, w in enumerate(np.linspace(pd.centre @ f.n, pg.centre @ f.n, 23)):
        e = .16 if i in (0, 22) else .055; pts = arcp[:, :1] * f.a + arcp[:, 1:] * UP + w * f.n
        m.ajoute(m.mappe(tube(pts, e, 6, False), 'acier'), 'fer', L=0 if i % 6 else 1)
    for q in range(2, 31, 2):
        a = arcp[q, 0] * f.a + arcp[q, 1] * UP; m.ajoute(m.mappe(tube([a + pd.centre @ f.n * f.n, a + pg.centre @ f.n * f.n], .04, 5, False), 'acier'), 'fer')
    # façades : arcades, baies, pilastres, corniches
    from outils import verriere_img
    m.uni('pierre_bas', (206, 195, 174), 8); ver, fen = verriere_img(m, 'arcade', (142, 132, 116), 4, 6), verriere_img(m, 'baie', (206, 200, 186), 4, 8); m.uni('dedans', (150, 132, 108), 7); m.uni('vitre', (60, 68, 78), 3)
    def travees(q, cs, fait=True):
        """travée de pierre redessinée au net (photo trop grossière de près) : arcade vitrée en retrait, baie cintrée, pilastres ; la frise sculptée reste en photo"""
        b, bas, ta, tb = 1.9, .7, dict(tex='pierre', mat='taille'), dict(tex='pierre_bas', mat='taille'); H, B = [], []; porche = abs((q.az - f.az + 180) % 360 - 180) < 5
        for u in cs:                                                             # une bande par travée : une seule baie par pièce, la découpe reste sûre
            H.append(R(rect(u - 1.45, 10.7, u + 1.45, 21.), .004, [R(arc(u - 1.28, 12.0, u + 1.28, 16.75), .09, [R(arc(u - 1.02, 12.35, u + 1.02, 16.75), -.5, img=fen, mat='verre', tex='pierre', cadre=(u - 1.02, 12.35, u + 1.02, 17.8))], **ta)], **ta))
            B.append(R(rect(u - 1.62, bas, u + 1.62, 10.05), .05, [R(arc(u - 1.5, bas, u + 1.5, 7.45), .12, [R(arc(u - 1.25, bas if porche else b, u + 1.25, 7.45), -1.42, img=ver, mat='verre', tex='pierre_bas', cadre=(u - 1.25, b, u + 1.25, 8.7))], **tb)], **tb))
        for u in [*[(a + c) / 2 for a, c in zip(cs, cs[1:]) if c - a < 4.4], cs[0] - 1.85, cs[-1] + 1.85]:
            if .2 < u < q.L - .2: H.append(R(rect(u - .4, 10.7, u + .4, 21.), .22, [R(rect(u - .4, 12, u + .4, 12.5), .32, **ta), R(rect(u - .4, 18.85, u + .4, 19.75), .36, **ta)], **ta))
        pr = unary_union([x.poly for x in H]); pb = unary_union([x.poly for x in B]); z = unary_union([q.union, rect(0, bas, q.L, q.y0 + .1)]).buffer(.05)
        H += [R(g, .004, **ta) for g in polys(z.intersection(rect(-1, 10.7, q.L + 1, 21.)).difference(pr)) if g.area > .02]; B += [R(g, .05, **tb) for g in polys(z.intersection(rect(-1, bas, q.L + 1, 10.05)).difference(pb)) if g.area > .02]; m.sculpte(q, H + B); pose = lambda u0, v0, w0, u1, v1, w1, tex, mat: m.ajoute(m.mappe(m.en_place(boite(u0, v0, w0, u1, v1, w1), q, 0, 0, 0), tex), mat, L=2)
        if not porche: pose(-.05, bas, -.3, q.L + .05, q.y0 + .02, .05, 'pierre_bas', 'taille')                             # la maquette s'arrête à 2,79 m : piliers et vitrages prolongés jusqu'au vrai sol
        else:
            e = [-.05, *[x for u in cs for x in (u - 1.25, u + 1.25)], q.L + .05]
            for a, c in zip(e[::2], e[1::2]): pose(a, bas, -1.42, c, q.y0 + .02, .12, 'pierre_bas', 'taille')
            for u in cs: pose(u - 1.3, b, -1.5, u + 1.3, q.y0 + .02, -1.42, 'vitre', 'verre'); pose(u - 1.3, b, -1.42, u + 1.3, b + .14, -1.36, 'dedans', 'fer'); pose(u - .03, b, -1.42, u + .03, q.y0 + .02, -1.38, 'dedans', 'fer')
    creux = [q for q in m.F if q.y0 < 4 and 7.5 < q.y1 < 10 and q.L < 4]                                                               # fonds d'arcade noirs de la maquette : verrières
    for q in creux: m.sculpte(q, [R(q.union.buffer(.02), .02, img=ver, mat='verre', cadre=(0, q.y0, q.L, q.y1))]); m.ajouts[-1].L[:] = 2; m.s.K[q.idx] = 9
    travees(f, [2.45 + 3.7 * k for k in range(7)])
    fait = [f, pg, pd]
    for q in m.F:
        if q.y1 > 23 and q.y0 < 4 and q.L > 5 and np.linalg.norm(q.centre - f.centre) > .5:
            z_ = sombre(q, rect(.2, 12, q.L - .2, 18.2), .55, amin=1.5, simp=.1, ferme=.6); cs = sorted([b.centroid.x for b in z_ if b.area > 5]); cs = [a for i, a in enumerate(cs) if i == 0 or a - cs[i - 1] > 2]
            if cs: travees(q, cs); fait.append(q)
        if q.y0 < 4 and q.y1 > 23 and q.L > 1:
            m.corniche(q, 0, q.L, 19.95, .95, .75, bouts=False); m.corniche(q, 0, q.L, 11.35, .5, .3, bandeau, bouts=False); m.corniche(q, 0, q.L, 10.0, .75, .5, bouts=False); m.corniche(q, 0, q.L, 22.95, .3, .2, bandeau, bouts=False)
    # laser 2023 : la verrière est à sa forme exacte mais 3,40 m plus haut, et plus longue ; statues et corniches ne bougent pas
    wa, wb = pd.centre @ f.n, pg.centre @ f.n; mur = max(q.centre @ -f.n for q in m.F if q.y0 < 4)
    def leve(P):
        w = P @ f.n; k = (P[:, 1] > 23.27) & (w < wb + .25); P = P.copy(); P[k, 1] = redresse.opera_hauteur(P[k, 1]); h = (P[:, 1] > 23.1) & (w < wb + .25) & (w > wa - .3); t = np.clip((w[h] - wa) / (wb - wa), 0, 1); P[h] += (t * .45 + (1 - t) * -min(mur + wa + .35, 2.2))[:, None] * f.n; return P
    for q, S, k in ((pg, m.s, pg.idx), (pg, sg, np.arange(len(sg))), (pd, m.s, pd.idx)):        # photo des pignons étirée régulièrement sur leur nouvelle hauteur
        g_, t_, A = q.reg[0]; x = q.plan(S.P[k]); v_ = x[..., 1]; x[..., 1] = 23.21 + (v_ + 3.4 * np.clip((v_ - 23.27) / .8, 0, 1) - 23.21) * .841; S.U[k] = np.concatenate([x, np.ones(x.shape[:2] + (1,))], -1) @ A
    m.redresse.append(leve)


# ===================================================================== théâtre des Célestins
def celestins(m):
    m.taille = 4096; m.dens_mur = 30; m.cible = 208; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .68, .38), force=1.15)
    f = m.facade(119, L=24.0); b = f.y0; fait = [f]; m.echantillon('pierre', f, 1, 5.6, 4, 7.5); C = []
    for u in (6.05, 11.85, 17.6):
        C.append(R(arc(u - 1.75, b, u + 1.75, 3.6, 8), .1, [R(arc(u - 1.42, b, u + 1.42, 3.65, 8), -.55, mat='verre')]))
        C.append(R(arc(u - 1.5, 9.6, u + 1.5, 13.3, 8), .1, [R(arc(u - 1.28, 9.65, u + 1.28, 13.45, 8), -.75, [R(rect(u - .85, 9.7, u + .85, 13.0), -1.0, mat='verre')])]))
        C.append(R(rect(u - .75, 7.6, u + .75, 9.0), -.35, mat='verre'))
        balcon_rond(m, f, u, 6.35, 2.75, 1.15); 
        for d in (-1.95, 1.95): m.demicolonne(f, u + d, 9.6, 13.4, .17, .22, 8, 'corinthien')
        m.corniche(f, u - 1.3, u + 1.3, 9.55, .25, .3, bandeau)
    AF = [R(rect(u - .72, .85, u + .72, 2.85), .2, img=affiche(m, i)) for i, u in enumerate((2.0, 8.75, 14.75, 21.4))]
    C += [R(rect(a, d, c, 16.2), .3) for a, d, c in ((.9, 7.5, 3.0), (8.25, 8.9, 9.65), (14.1, 8.9, 15.5), (20.6, 7.5, 22.8))] + [R(rect(.2, b, 3.6, 7.8), .12), R(rect(20.2, b, 23.8, 7.8), .12)]
    m.sculpte(f, C + AF)
    for u in (1.95, 21.65): m.bosse(f, rect(u - .8, 7.85, u + .8, 10.8), .5, .08, .29); m.ajoute(m.projette(m.en_place(boite(-.8, 0, 0, .8, .4, 1.0), f, u, 7.45, .1), f))
    for u in (2, 6.05, 11.85, 17.6, 21.8): m.bosse(f, rect(u - 1.4, 18.3, u + 1.4, 20.2), .18, .1)
    m.corniche(f, 0, f.L, 16.6, 1.0, .8); m.corniche(f, 0, f.L, 20.6, .7, .55); m.corniche(f, 0, f.L, 5.5, .4, .25, bandeau)
    d = f.n[[0, 2]]; m.ajoute(m.mappe(marches(f.p3([3.6, 0], .1)[[0, 2]], f.p3([20.2, 0], .1)[[0, 2]], d, 6, .15, .34, -1.5), m.uni('marche', (190, 182, 168), 4)), L=1)
    for q in m.F:
        if abs(q.az - 119) < 3 and 6 < q.L < 6.5 and q.y1 < 19:
            u = 2.75 if q.centre[2] < -240 else 3.6; uu = 4.7 if u < 3 else .5; m.sculpte(q, [R(rect(u - 1.05, 3.95, u + 1.05, 10.45), .03, img=copie(m, f'mur{q.idx[0]}', q, uu, 4, uu + 1.1, 10.4)), R(rect(u - .95, 10.5, u + .95, 12.7), -.28, mat='verre'), R(rect(u - 1, -.1, u + 1, 2.75), -.28, mat='verre')]); fronton(m, q, u, 1.75, 13.4, .7, .5, arrondi=True); fait.append(q)
    autres(m, fait, 24, seuil=.5, ferme=.25, simp=.09, amin=.5, w=-.28, bleu=16)
    for q in m.F:
        if q.L > 30 and q.y0 < 0 and 15 < q.y1 < 20 and abs(q.az - 119) > 20 and finesse(m, q) > 20: m.corniche(q, 0, q.L, 16.1, .8, .6, bouts=False); m.corniche(q, 0, q.L, 6.4, .5, .3, bandeau, bouts=False)


# ===================================================================== Saint-Nizier
def saint_nizier(m):
    m.taille = 4096; m.dens_mur = 28; m.cible = 200; m.nuit = dict(bas=(1.0, .72, .42), haut=(.75, .72, .95), force=1.0)
    F = [q for q in m.F if abs(q.az - 266) < 4 and q.centre[0] < 82]; f = m.facade(266, 77, -769, y=20); g = m.facade(266, 77, -778, y=16)
    m.echantillon('pierre', m.F[0], .3, 16.5, 1.8, 24); b = g.y0
    m.sculpte(g, [R(rect(0, b, 3.0, 15), .3), R(ogive(4.15, b, 8.9, 5.0, 9.0), .15, [voussures(5.55, 7.5, b, 5.0, 6.7, 4.35, 8.7, 8.7, 1.3, 5, [R(rect(5.7, b, 7.35, 4.2), -1.5, mat='bois')])]), R(rond(6.2, 23.2, 1.62, 32), .16, [R(rond(6.2, 23.2, 1.42, 32), .04)]),
                  *[R(q, -.5, mat='verre') for q in sombre(g, rect(4.6, 28, 8.8, 33), .5, amin=.4, simp=.07, ferme=.15)]])
    m.corniche(g, 3.2, g.L, 15.9, .35, .3, bandeau); m.corniche(g, 3.2, g.L, 14.9, .3, .3, bandeau); m.corniche(g, 0, g.L, 27.3, .5, .35)
    m.rampant(g, (4.0, 9.2), (6.5, 14.2), .2, .15, .15); m.rampant(g, (9.0, 9.2), (6.5, 14.2), .2, .15, .15)
    m.sculpte(f, [R(q, -.6, mat='verre') for q in sombre(f, ogive(4.4, 21.5, 8.6, 24.2, 27.3), .55, amin=.05, simp=.05, ouvre=0)] + [R(poly((0.3, 17.3), (13.4, 17.3), (6.5, 20.6)), .25)])
    m.bosse(f, rect(5.6, 18.9, 7.4, 22.3), .4, .09, .2); m.corniche(f, .1, f.L - .1, 16.6, .7, .55); m.rampant(f, (.1, 17.4), (6.6, 20.4), .4, .5, .1); m.rampant(f, (f.L - .1, 17.4), (6.6, 20.4), .4, .5, .1); m.corniche(f, 0, f.L, 21.4, .4, .35, bandeau)
    h = [q for q in F if q is not f and q is not g and q.y1 > 25 and q.L > 4]
    for q in h:
        z = sombre(q, rect(.2, q.y0, q.L - .2, 7.5), .45, amin=1.2, simp=.1, ferme=.5); u = z[0].centroid.x if z else None
        C = [R(z_, -.5, mat='verre') for z_ in sombre(q, rect(.2, 9, q.L - .2, q.y1 - .3), .5, amin=.35, simp=.07, ferme=.2)]
        if u and q.L > 6: C.append(R(ogive(u - 2.4, q.y0, u + 2.4, 5, 9), .15, [voussures(u - .95, u + .95, q.y0, 5, 6.7, u - 2.2, u + 2.2, 8.7, 1.3, 5, [R(rect(u - .85, q.y0, u + .85, 4.2), -1.5, mat='bois')])]))
        m.sculpte(q, C)
    for q in m.F:
        if q.L > 25 and q.y1 > 27 and q.y0 > 8: m.corniche(q, 0, q.L, 15.6, .5, .35, bandeau, bouts=False); m.corniche(q, 0, q.L, 27.0, .55, .5, bouts=False)
    autres(m, [f, g, *h], 20, seuil=.55, ferme=.1, simp=.08, amin=.3, w=-.45)


# ===================================================================== Palais de Justice
def palais_justice(m):
    m.taille = 4096; m.dens_mur = 22; m.cible = 206; m.nuit = dict(bas=(1.0, .76, .5), haut=(1.0, .72, .45), force=1.3)
    s = m.s; n = s.normales(); c = s.centres(); f = m.facade(105, L=78.8); m.echantillon('pierre', f, 1, .5, 5, 3.2); m.echantillon('mur', f, 12, 9.5, 22, 12.5)
    # les 24 colonnes corinthiennes cannelées
    t = [i for i, p in enumerate(IMGS) if p.endswith('46_BT_4.jpg')][0]; k = s.T == t; P = c[k]
    from scipy.cluster.hierarchy import fcluster, linkage
    l = fcluster(linkage(P[:, [0, 2]], 'single'), .9, 'distance'); K = joint([colonne(9.7, .62, 16, 'corinthien', True)]); a = np.radians(180 - f.az); m.proche_cache(k)
    m.uni('colonne', (214, 208, 196), 4); s.T[k] = m.ech['colonne']; s.U[k] = 20
    for j in np.unique(l):
        q = P[l == j]; ce = (q.min(0) + q.max(0)) / 2; ps = s.P[np.nonzero(k)[0][l == j]].reshape(-1, 3); ce = (ps.min(0) + ps.max(0)) / 2; m.ajoute(m.mappe(K.bouge(roty(a), (ce[0], 5.0, ce[2])), 'colonne'), L=0)
    C = [R(rect(u - .62, 6.55, u + .62, 8.7), -.4, mat='verre') for u in (8.4, 11.65, 14.9, 18.15, 21.5, 24.8, 28.1, 31.35, 34.5, 50.2, 53.5, 56.75, 60, 63.35, 66.7, 70, 73.25, 76.5)]
    C += [R(rect(a_, 5.0, b_, 12.1), -.5, mat='bronze') for a_, b_ in ((38.3, 40.5), (41.3, 44.1), (45, 47.0))] + [R(rect(37.3, 12.15, 47.9, 13.1), .35), R(rect(2.4, 5.1, 4.2, 8.35), -.3, mat='verre'), R(rond(42.7, 13.5, .5, 20), .4)]
    m.sculpte(f, C); fronton(m, f, 3.3, 2.0, 9.1, .75, .45)
    for u in (37.8, 40.9, 44.55, 47.4): m.ajoute(m.projette(m.en_place(colonne(7.15, .36, 12, 'ionique'), f, u, 5.0, .38), f))
    m.escalier((n[:, 1] > .25) & (n[:, 1] < .985) & (c[:, 1] < 5.2) & (c[:, 0] > -303 + 8) & (s.ty != 'R') & (s.aires() > .3), .165, 'pierre')
    # denticules sous la corniche du portique
    g = [q for q in m.F if abs(q.az - 105) < 5 and q.L > 60 and q.y0 > 13]
    for q in g[:3]:
        if q.y0 < 17: 
            D = boite(-.14, 0, 0, .14, .28, .3); y = q.y1 - .32; m.ajoute(joint([m.projette(m.en_place(D, q, u, y), q) for u in np.arange(.3, q.L, .56)]))
    autres(m, [f, *g], 22, seuil=.55, ferme=.3, simp=.1, amin=.5, w=-.28, bleu=14)


# ===================================================================== Hôtel-Dieu
def hotel_dieu(m):
    m.taille = 4096; m.dens_mur = 17; m.cell = 1024; m.cible = 204; m.nuit = dict(bas=(1.0, .74, .44), haut=(1.0, .7, .42), force=1.0)
    m.annexe_mode = 'photo'
    A = m.facade(105, 404, -187, L=77.5); B = m.facade(104, 370, -54, L=79.9); D = m.facade(105, 387, -121, L=38.7); fen = image_fenetre(m, 'gf', (206, 208, 200), 4, 7); vit = image_fenetre(m, 'vit', (60, 56, 50), 2, 3)
    m.echantillon('pierre', A, 5, 9, 11, 9.6)
    def bay(q, cs, pav=()):
        C = []; b = q.y0
        for u in cs:
            C.append(R(arc(u - 1.72, b, u + 1.72, 4.6, 8), -.5, [R(rect(u - 1.45, b, u + 1.45, 2.9), -.75, img=vit, mat='verre'), R(arc(u - 1.0, 3.6, u + 1.0, 5.1, 6), -.75, img=fen, mat='verre')]))
            C.append(R(rect(u - 1.62, 9.3, u + 1.62, 15.4), .1, [R(rect(u - 1.25, 9.5, u + 1.25, 14.95), -.35, img=fen, mat='verre')]))
            if u in pav: C.append(R(rond(u, 19.65, 1.4, 24), .14, [R(rond(u, 19.65, 1.05, 24), -.3, img=fen, mat='verre')])); m.bosse(q, rect(u - 1.75, 15.1, u + 1.75, 17.4), .28, .11)
            else: C.append(R(rect(u - 1.6, 17.5, u + 1.6, 21.6), .1, [R(rect(u - 1.25, 17.95, u + 1.25, 21.3), -.3, img=fen, mat='verre')]))
            m.corniche(q, u - 1.75, u + 1.75, 15.35, .3, .3); 
        m.corniche(q, 0, q.L, 7.75, .65, .4, bouts=False); m.corniche(q, 0, q.L, 21.65, .75, .8, bouts=False); m.corniche(q, 0, q.L, 9.0, .3, .2, bandeau, bouts=False); return C
    ca = (2.85, 8.95, 15.1, 21.5, 27.7, 33.9, 40.0, 46.2, 52.6, 58.8, 64.5, 70.0, 75.4); cb = (3.7, 9.05, 14.5, 20.4, 26.6, 32.8, 38.8, 45.1, 51.4, 57.6, 63.6, 69.9, 76.1)
    m.sculpte(A, bay(A, ca, (64.5, 70.0, 75.4))); m.sculpte(B, bay(B, cb, (3.7, 9.05, 14.5)))
    # pavillon du Grand Dôme
    C = bay(D, (3.9, 35.6), (3.9, 35.6)) if False else []
    b = D.y0; cen = []
    for u in (3.9, 35.6): C += [R(arc(u - 1.72, b, u + 1.72, 4.6, 8), -.5, [R(rect(u - 1.45, b, u + 1.45, 2.9), -.75, img=vit, mat='verre'), R(arc(u - 1.0, 3.6, u + 1.0, 5.1, 6), -.75, img=fen, mat='verre')]), R(rect(u - 1.25, 9.5, u + 1.25, 14.95), -.35, img=fen, mat='verre'), R(rond(u, 19.65, 1.05, 24), -.3, img=fen, mat='verre')]
    for u in (11.5, 27.9): cen += [R(arc(u - 1.5, -.6, u + 1.5, 3.4, 8), .15, [R(arc(u - 1.1, -.4, u + 1.1, 3.4, 8), -.4, img=vit, mat='verre')]), R(rect(u - 1.15, 7.6, u + 1.15, 12.2), -.35, img=fen, mat='verre'), R(arc(u - 1.05, 15.0, u + 1.05, 16.4, 8), -.35, img=fen, mat='verre'), R(rect(u - 1.1, 22.2, u + 1.1, 24.9), -.35, img=fen, mat='verre')]; fronton(m, D, u, 1.8, 13.0, .5, .5, .55, True)
    cen += [R(rect(17.4, b, 22.0, 5.4), .25, [R(rect(17.9, b, 21.5, 4.9), -.9, mat='bois')]), R(rect(17.7, 7.5, 21.7, 13.6), .15, [R(rect(18.05, 7.6, 21.35, 13.2), -.35, img=fen, mat='verre')]), R(rect(18.2, 22.6, 21.4, 25.5), -.35, img=fen, mat='verre')]
    cen += [R(rect(a_, 7, a_ + 1.2, 17.6), .3) for a_ in (8.0, 14.1, 16.1, 22.4, 24.4, 30.1)]
    m.sculpte(D, C + [R(rect(7.2, b, 31.5, 28.9), .55, cen)])
    for v, h, e in ((5.9, .8, .4), (17.7, .5, .3), (19.4, 1.0, .85), (27.9, .8, .6)): m.corniche(D, 7.1, 31.6, v, h, e, w=.55)
    fronton(m, D, 19.7, 2.6, 14.3, 1.0, .7, .55)
    for u in (9.2, 15.0, 24.6, 30.4): m.bosse(D, rect(u - .9, 20.6, u + .9, 24.8), .5, .1, .55)
    for a_, b_ in ((0, 7.2), (31.5, 38.7)): m.corniche(D, a_, b_, 7.75, .65, .4); m.corniche(D, a_, b_, 21.4, .75, .8)
    # couronnement du Grand Dôme : lanterne coiffée, boule et croix, groupes sculptés aux angles de l'attique
    s = m.s; P = s.P.reshape(-1, 3); ce = D.p3([19.7, 0], -10.); q = P[(np.hypot(P[:, 0] - ce[0], P[:, 2] - ce[2]) < 9)]; y1 = q[:, 1].max(); la = q[q[:, 1] > y1 - .3].mean(0); m.uni('plomb', (112, 122, 130), 4); r = np.hypot(*(q[q[:, 1] > y1 - .3] - la)[:, [0, 2]].T).max()
    m.ajoute(tour([(r * 1.22, 0), (r * 1.25, .25), (r * 1.05, .4), (r * .98, .9), (r * .72, 1.7), (r * .3, 2.2), (.18, 2.5), (.16, 2.9), (.42, 3.1), (.5, 3.45), (.42, 3.8), (.1, 4.0)], 16).bouge(t=(la[0], y1 - .05, la[2])), 'metal_toit', 'plomb', L=2); m.ajoute(croix(1.5, .45, .06).bouge(roty(np.radians(180 - D.az)), (la[0], y1 + 3.9, la[2])), 'or', 'plomb', L=2)
    g = modele('assise2'); g = g.prend(g.P[..., 1].min(1) > .11); a = np.radians(180 - D.az); m.uni('statue', (196, 188, 170), 5)
    for u, e in ((8.6, 1), (17.6, 1), (21.8, -1), (30.8, -1)):
        x = g.bouge(e=(3.1 * e, 3.1, 3.1)).bouge(roty(a + e * .75), D.p3([u, 28.5], .1)); m.ajoute(x, 'pierre', 'statue', L=0)
        m.ajoute(m.en_place(boite(-.9, 0, -.9, .9, .65, .5), D, u, 28.3, .3), 'pierre', 'statue', L=1)
    autres(m, [A, B, D], 45, seuil=.55, ferme=.4, simp=.24, amin=.9, bleu=20, w=-.3)


# ===================================================================== Palais de la Bourse
def bourse(m):
    m.taille = 4096; m.dens_mur = 24; m.cible = 200; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .68, .38), force=1.0); sans_rose(m); fait = []
    A = m.facade(1, 308, -726, L=7.1); B = m.facade(1, 331, -726, L=6.9); a = copie(m, 'aile', A, 0, A.y0 + .1, A.L, 17.7); m.echantillon('pierre', A, .2, 5.6, 6.8, 7.2)
    for q in m.F:      # ailes sud : de grandes affiches couvraient la façade, on y repose l'aile nord
        if abs(q.az - 181) < 3 and 6 < q.L < 7 and q.y0 < 1 and 17 < q.y1 < 18:
            L_ = []
            for u in (q.L * .27, q.L * .75): L_ += [(u, .9, 5.2), (u, 8.2, 12.9)]
            m.sculpte(q, [R(q.union.buffer(.05), .003, [], img=a)]); fait.append(q)
    N = m.facade(1, 318, -728, L=15.5); S = m.facade(180, 318, -663, L=16.4); ar = copie(m, 'arche', N, 2.05, 1, 5.5, 8.1); bd = copie(m, 'bande', N, 2.05, 6.9, 5.4, 8.6); as_ = copie(m, 'arches', S, 6.45, 2.1, 10.05, 6.8)
    m.sculpte(N, [R(rect(6.15, 1, 9.6, 8.1), .02, img=ar)] + [R(arc(u - 1.4, .9, u + 1.4, 4.4, 8), -.45, mat='verre', img=None) for u in (3.95, 11.75)] + [R(arc(u - 1.4, 9.0, u + 1.4, 12.0, 8), -.4, mat='verre') for u in (3.85, 7.95, 11.95)]); fait.append(N)
    m.sculpte(S, [R(rect(u - 1.8, 2.1, u + 1.8, 6.8), .02, img=as_) for u in (3.75, 12.75)] + [R(rect(u, 6.8, u + 3.3, 8.75), .03, img=bd) for u in (1.6, 4.9, 8.2, 11.5)] + [R(arc(u - 1.4, 9.9, u + 1.4, 12.8, 8), -.4, mat='verre') for u in (3.95, 8.3, 12.65)]); fait.append(S)
    for q in m.F:
        if q.L > 5 and q.y0 < 1 and q.y1 > 17 and not m.cour(q):
            for v, h, e in ((7.0, .55, .35), (13.9, .5, .35), (min(q.y1, 22.4) - 1.0, .95, .75)):
                if v < q.y1 - .5: m.corniche(q, 0, q.L, v, h, e, bouts=False)
    autres(m, fait, 14, seuil=.52, ferme=.25, simp=.12, amin=.7, w=-.3)


def gare_saint_paul(m):
    m.cible = 205; sans_rose(m)
    for q in m.F:
        if q.L > 5 and q.y0 < 5 and q.y1 > 24: m.corniche(q, 0, q.L, 12.6, .55, .35, bouts=False); m.corniche(q, 0, q.L, 23.4, .8, .6, bouts=False)
        if q.L > 11 and 80 < q.az < 88: m.sculpte(q, [R(rect(1.2, 11.6, 10.6, 12.5), .1)])
    autres(m, (), 20, seuil=.5, ferme=.3, simp=.1, amin=.6)


def office_tourisme(m):
    vit = image_fenetre(m, 'vit', (60, 60, 58), 2, 2)
    for q in m.F:
        if q.L > 20: k = q.L / 26.6; m.sculpte(q, [R(arc(u * k - 1.05, -.95, u * k + 1.05, 1.55, 5, 0) if False else surbaisse(u * k - 1.05, -.95, u * k + 1.05, 1.5, 2.05), -.3, img=vit, mat='verre') for u in (4.6, 7.55, 10.35, 13.25, 16.1, 19.0, 21.95)]); m.corniche(q, 0, q.L, 2.75, .45, .4)
    m.dens_mur = 40; autres(m, (), 20)
def pavillon_bellecour(m): m.dens_mur = 40; auto(m, 20, seuil=.45, amin=1.); [m.corniche(q, 0, q.L, 2.9, .4, .35) for q in m.F if q.L > 9 and q.y0 < 0]


def monoprix(m):
    """immeuble de verre des Cordeliers : enseignes effacées, rez-de-chaussée en vitrines"""
    vit = image_fenetre(m, 'vit', (70, 72, 74), 2, 2); m.uni('alu', (120, 124, 128), 3); sans_rose(m); m.cible = 160
    for q in m.F:
        if q.aire < 8: continue
        if q.y1 < 1.6: n = max(1, int(q.L / 3)); m.sculpte(q, [R(q.union.buffer(.05), .002, [R(rect(q.L * i / n + .12, q.y0, q.L * (i + 1) / n - .12, q.y1 - .55), -.18, img=vit, mat='verre') for i in range(n)], tex='alu')])
        else: m.s.M[q.idx] = IDM['verre']


def hotel_des_postes(m): m.taille = 4096; m.dens_mur = 14; autres(m, (), 60, seuil=.5, ferme=.5, simp=.25, amin=1.6)


# ===================================================================== ponts
def conforme(m, tapis=None, pas=5., dmax=3.):
    """met le tablier à la hauteur de la chaussée dessinée par l'équipe rues (pontAt - 6 cm) ; le pied des piles ne bouge pas"""
    k, h, U_ = dessus(m, tapis); mr = np.array(U_.minimum_rotated_rectangle.exterior.coords)[:3]; e = max(mr[1] - mr[0], mr[2] - mr[1], key=np.linalg.norm); ax = e / np.linalg.norm(e)
    m.s = tranche(m.s, ax, pas); m._F = None; s = m.s; m.s.ty = np.full(len(s), 'X'); m.s.fid = np.arange(len(s)); q = s.P.reshape(-1, 3); y0 = min(q[:, 1].min(), 1e9)
    H = h(q[:, [0, 2]]); d = pont_at(q[:, [0, 2]]) - .06 - H; vu = ~np.isnan(d)
    if vu.any() and not vu.all():                                              # bords et piles hors du tablier connu : même correction que le point connu le plus proche
        from scipy.spatial import cKDTree
        v = np.nonzero(vu & (np.abs(np.nan_to_num(d, nan=9)) < dmax))[0]; e, i = cKDTree(q[v][:, [0, 2]]).query(q[~vu][:, [0, 2]]) if len(v) else (np.zeros((~vu).sum()), None); d[~vu] = np.where(e < 12, d[v][i], 0) if len(v) else 0
    d = np.nan_to_num(d); bon = np.abs(d) <= dmax; d = np.where(bon, d, 0)
    if min(np.linalg.norm(mr[1] - mr[0]), np.linalg.norm(mr[2] - mr[1])) < 9:   # passerelle étroite : le relevé y attrape les garde-corps ; correction lissée le long de l'axe, égale sur toute la largeur
        from scipy.ndimage import gaussian_filter1d
        a = q[:, [0, 2]] @ ax; g = np.arange(a.min(), a.max() + 1, 1.); z = bon & (np.abs(q[:, 1] - H) < .6); z = z if z.sum() > 50 else bon; t = np.array([np.median(d[z & (np.abs(a - x) < 5)]) if (z & (np.abs(a - x) < 5)).any() else 0 for x in g]); d = np.interp(a, g, gaussian_filter1d(t, 5, mode='nearest'))
    w = np.clip((q[:, 1] - y0) / np.maximum(H - 1.4 - y0, .5), 0, 1); s.P = (q + np.c_[0 * d, d * w, 0 * d]).reshape(-1, 3, 3); print('  tablier ajusté', np.percentile(d, [5, 50, 95]).round(2), len(s), 'triangles')


def dessus(m, tapis=None):
    """tablier : triangles du dessus (photo d'avion), fonction hauteur(x,z), contour"""
    from shapely.geometry import Polygon
    s = m.s; n = s.normales(); pk = np.isin(s.T, [i for i, p in enumerate(IMGS) if (tapis or 'PACK') in p]); k = (n[:, 1] > .9) & pk
    if s.aires()[k].sum() < 100: k = (n[:, 1] > .9) & (s.aires() > 1.5) & (s.centres()[:, 1] > np.percentile(s.P[..., 1], 45))
    P = s.P[k]; from scipy.spatial import cKDTree
    q = np.concatenate([P.reshape(-1, 3), P.mean(1), (P[:, 0] + P[:, 1]) / 2, (P[:, 1] + P[:, 2]) / 2, (P[:, 0] + P[:, 2]) / 2])
    # échantillonnage fin des grands triangles
    ex = []
    for t in P[s.aires()[k] > 6]:
        nb = int(min(40, np.sqrt(np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) / 2) / .8)) + 2; a, b = np.meshgrid(np.linspace(0, 1, nb), np.linspace(0, 1, nb)); o = a + b <= 1; ex.append(t[0] + a[o][:, None] * (t[1] - t[0]) + b[o][:, None] * (t[2] - t[0]))
    q = np.concatenate([q, *ex]); T = cKDTree(q[:, [0, 2]])
    def h(xz):
        d, i = T.query(np.atleast_2d(xz), k=4); w = 1 / (d + .02) ** 2; return (q[i, 1] * w).sum(1) / w.sum(1)
    U_ = unary_union([Polygon(p[:, [0, 2]]).buffer(.05, join_style=2) for p in P]).buffer(-.05, join_style=2)
    return k, h, U_


def rives(U_, lmin=8.):
    """longues rives du tablier, orientées, sous forme de polylignes xz"""
    from shapely.ops import linemerge
    R_ = []; mr = np.array(U_.minimum_rotated_rectangle.exterior.coords)[:4]; e = [mr[1] - mr[0], mr[2] - mr[1]]; ax = max(e, key=np.linalg.norm); ax = ax / np.linalg.norm(ax); L_ = []
    for p in polys(U_.simplify(.12)):
        c = np.array(p.exterior.coords); seg = []
        for a, b in zip(c[:-1], c[1:]):
            d = b - a; l = np.linalg.norm(d)
            if l > .5 and abs(d @ ax) / l > .8: seg.append(LineString([a, b]))
        g = linemerge(seg) if len(seg) > 1 else seg[0] if seg else None
        if g is None: continue
        for l in getattr(g, 'geoms', [g]):
            if l.length > lmin: L_.append(np.array(l.coords))
    return L_, ax


def garde_corps(m, ligne, h, style='barreaux', haut=1.05, retrait=.12, tex='fer', U_=None, mat='fer', pas=.15):
    """garde-corps de métal suivant une rive ; ligne (n,2) xz"""
    from shapely.geometry import Point
    li = LineString(ligne); n = max(1, int(li.length / 2.)); t = np.linspace(0, li.length, n + 1); p = np.array([li.interpolate(a).coords[0] for a in t])
    d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); nor = np.stack([-d[:, 1], d[:, 0]], 1)
    if U_ is not None and not U_.contains(Point(*(p[len(p) // 2] + nor[len(p) // 2] * .4))): nor = -nor
    p = p + nor * retrait; y = h(p); A = np.c_[p[:, 0], y, p[:, 1]]; S = []
    def barre(a, b, r): # prisme à 4 faces sans bouts
        u = b - a; v = np.cross(u, UP) if abs(u[1]) < .9 * np.linalg.norm(u) else np.cross(u, [1., 0, 0]); v = v / np.linalg.norm(v) * r; w = np.cross(u, v); w = w / np.linalg.norm(w) * r
        G = np.array([[a + v + w, b + v + w], [a - v + w, b - v + w], [a - v - w, b - v - w], [a + v - w, b + v - w]]); q = grille(G, True)
        if (q.normales() * (q.centres() - (a + b) / 2)).sum() < 0: q.P = q.P[:, ::-1]
        q.A[:] = 20; return q
    H_ = UP * haut
    lisses = {'barreaux': (.12, haut), 'croix': (.1, haut - .12, haut), 'cables': (haut,), 'plein': (.1, haut)}[style]
    for i in range(n):
        a, b = A[i], A[i + 1]
        for l in lisses: S.append(barre(a + UP * l, b + UP * l, .035 if l == haut else .02))
        S.append(barre(a, a + H_, .032))
        if style == 'barreaux':
            k = max(1, int(np.linalg.norm(b - a) / pas))
            for j in range(1, k): q = a + (b - a) * j / k; S.append(barre(q + UP * .12, q + H_, .009))
        elif style == 'croix':
            k = max(1, int(round(np.linalg.norm(b - a) / .9)))
            for j in range(k):
                q0, q1 = a + (b - a) * j / k, a + (b - a) * (j + 1) / k; S += [barre(q0 + UP * .1, q1 + UP * (haut - .12), .013), barre(q1 + UP * .1, q0 + UP * (haut - .12), .013)]
                c = (q0 + q1) / 2 + UP * (haut / 2 - .01); e = (q1 - q0) / np.linalg.norm(q1 - q0); o = [c + (e * np.cos(x) + UP * np.sin(x)) * .17 for x in np.linspace(0, 2 * np.pi, 9)]; S += [barre(o[x], o[x + 1], .012) for x in range(8)]
                if j: S.append(barre(q0, q0 + H_, .018))
        elif style == 'cables':
            for l in np.linspace(.15, haut - .12, 7): S.append(barre(a + UP * l, b + UP * l, .006))
    s = joint(S); m.ajoute(m.mappe(s, tex), mat, L=0)
    return A


def pont_auto(m, style=None, fer=(52, 56, 58), haut=1.05, lampe=None, pas_lampe=28., retrait=.15, mats=None, garde=False, tablier=True, tapis=None):
    """nettoyage commun : tablier abaissé (la chaussée est dessinée par l'équipe rues), métal, lampes, garde-corps"""
    m.dens_mur = 40; m.cible = 186; m.k_eq = .35; m.uni('fer', fer, 3); m.uni('chaussee', (92, 92, 94), 4); m.uni('lampe', (240, 236, 224), 2); s = m.s
    conforme(m, tapis); s = m.s; k, h, U_ = dessus(m, tapis); m.h_tab = h; n = s.normales()
    # métal sans photo : mâts, câbles, consoles
    z = s.T < 0; s.T[z] = m.ech['fer']; s.U[z] = s.P[z][..., [0, 1]] % 8 * 4 + 6; s.M[z] = IDM['fer']
    c = s.centres(); dy = c[:, 1] - h(c[:, [0, 2]])
    if tablier: s.T[k] = m.ech['chaussee']; s.U[k] = s.P[k][..., [0, 2]] % 40 + 2
    L_, ax = rives(U_)
    if style:
        dr = np.min([np.min([np.linalg.norm(np.cross(np.r_[b - a, 0], np.c_[c[:, [0, 2]] - a, np.zeros(len(c))])[:, 2:], axis=1) / np.linalg.norm(b - a) for a, b in zip(l[:-1], l[1:])], axis=0) for l in L_], axis=0) if L_ else np.zeros(len(c))
        g = (dr < .5) & (np.abs(n[:, 1]) < .3) & (dy > -.1) & (dy < 1.6) & ~z; y = s.P[..., 1] - h(c[:, [0, 2]])[:, None]; g &= (y.max(1) < 1.7) & (y.min(1) > -.8)
        if not garde: m.proche_cache(g)
        for l in L_: garde_corps(m, l, h, style, haut, retrait, U_=U_)
    if lampe: m.retire(z & (dy > .3))
    # têtes de lampes
    if z.any() and not lampe:
        from scipy.cluster.hierarchy import fcluster, linkage
        i = np.nonzero(z & (dy > 2.2))[0]
        if 3 < len(i) < 30000:
            cx = c[i][:, [0, 2]]; q = np.round(cx / 1.2).astype(int); _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1); cen = np.array([cx[inv == j].mean(0) for j in range(inv.max() + 1)]); lab = fcluster(linkage(cen, 'single'), 2.2, 'distance')[inv] if len(cen) > 1 else np.ones(len(i), int)
            lampes = []
            for j in np.unique(lab):
                t = i[lab == j]; P = s.P[t].reshape(-1, 3); e = P.max(0) - P.min(0)
                if max(e[0], e[2]) > 6 or P[:, 1].max() - h(P[:1, [0, 2]])[0] > 13: continue
                y1 = P[:, 1].max(); tete = t[(c[t, 1] > y1 - .55)]
                if len(tete): s.M[tete] = IDM['lumiere']; s.T[tete] = m.ech['lampe']; s.U[tete] = 20; lampes.append(P[:, [0, 2]].mean(0))
            m.lampes = lampes
    if lampe:
        f, lu = candelabre(*lampe); f = m.mappe(f, 'fer'); lu = m.mappe(lu, 'lampe'); m.uni('lampe', (240, 236, 224), 2)
        for l in L_:
            li = LineString(l); nb = max(1, int(li.length / pas_lampe))
            for j in range(nb):
                p = np.array(li.interpolate((j + .5) * li.length / nb).coords[0]); cc = np.array(U_.centroid.coords[0]); d = np.array([-ax[1], ax[0]]); d = d * np.sign((cc - p) @ d) * .55; p = p + d; y = h(p)[0]
                m.ajoute(f.bouge(t=(p[0], y, p[1])), 'fer'); m.ajoute(lu.bouge(t=(p[0], y, p[1])), 'lumiere')
    return h, U_, L_, ax


VERT = (58, 84, 70)
def pont_lafayette(m): pont_auto(m, 'croix', (92, 118, 104), 1.1, retrait=.35)
def pont_universite(m): pont_auto(m, 'croix', (70, 98, 74), 1.05)
def pont_juin(m): pont_auto(m, 'barreaux', (70, 74, 78), 1.05)
def pont_feuillee(m): pont_auto(m, 'barreaux', (96, 112, 104), 1.05)
def pont_guillotiere(m): pont_auto(m, 'barreaux', (92, 118, 108), 1.05)
def pont_tassigny(m): pont_auto(m, 'barreaux', (84, 108, 98), 1.05)
def pont_morand(m): pont_auto(m, 'barreaux', (110, 116, 118), 1.05)
def pont_kitchener(m): pont_auto(m, 'barreaux', (60, 100, 104), 1.05)
def pont_wilson(m): pont_auto(m, None, (64, 66, 66)); m.uni('dalle', (196, 192, 184), 4); chaperon(m, 'dalle')
def passerelle_justice(m): pont_auto(m, 'cables', (112, 24, 26), 1.1, retrait=.08)
def passerelle_saint_vincent(m): pont_auto(m, 'barreaux', (136, 62, 46), 1.1, retrait=.08)
def passerelle_saint_georges(m): pont_auto(m, 'barreaux', (128, 34, 30), 1.1, retrait=.08)
def passerelle_college(m): pont_auto(m, 'barreaux', (92, 96, 100), 1.1, retrait=.08)
def passerelle_homme_roche(m): pont_auto(m, 'barreaux', (140, 44, 34), 1.1, retrait=.08, tapis='08_T_1')
def passerelle_quatre_vents(m): pont_auto(m, 'cables', (120, 124, 126), 1.1, retrait=.08)
def pont_koenig(m):
    """pont de béton de 1972 : la maquette superpose des faces de teintes différentes, une seule matière les accorde"""
    pont_auto(m, None, (150, 152, 150)); m.uni('beton', (166, 160, 146), 6); s = m.s; k = s.T != m.ech['chaussee']; s.T[k] = m.ech['beton']; s.C[k] = 1; s.M[k] = 0
    t = s.prend(k); m.mappe(t, 'beton'); s.U[k] = t.U; s.O[k] = 1


def viaduc_quarantaine(m): pont_auto(m, 'barreaux', (96, 98, 100), 1.0)


def pont_bonaparte(m):
    """pont de pierre de taille de 1950 : parapet plein couronné d'une dalle, candélabres"""
    pont_auto(m, None, (54, 58, 58), lampe=(5.4, 4), pas_lampe=36.); m.nuit = dict(bas=(1.0, .72, .4), haut=(1.0, .7, .4), force=1.1); m.uni('dalle', (198, 190, 172), 5); m.uni('calcaire', (204, 194, 172), 6)
    s = m.s; k = s.M == 0; ch = s.T == m.ech['chaussee']; k &= ~ch; s.M[k] = IDM['taille']; t = s.prend(k); m.mappe(t, 'calcaire'); s.U[k] = t.U; s.T[k] = t.T; s.O[k] = 1
    chaperon(m, 'dalle')


def chaperon(m, tex, e=.07, ep=.14):
    """dalle débordante sur le dessus des parapets"""
    s = m.s; n = s.normales(); c = s.centres(); h = m.h_tab; dy = c[:, 1] - h(c[:, [0, 2]]); q = np.nonzero((n[:, 1] > .9) & (dy > .5) & (dy < 1.6))[0]
    if not len(q): return
    i, inv = soude(s.P[q].reshape(-1, 3), 5e-3); t = inv.reshape(-1, 3); V = s.P[q].reshape(-1, 3)[i]
    ar = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, nb = np.unique(ar, axis=0, return_counts=True); S = []
    haut = s.prend(q); haut.P[..., 1] += ep; S.append(haut)
    for a, b in u[nb == 1]:
        A, B = V[a], V[b]
        if np.linalg.norm(B - A) < .05: continue
        ce = V[t[(t == a).any(1) & (t == b).any(1)][0]].mean(0); d = B - A; no = np.array([-d[2], 0, d[0]]); no /= np.linalg.norm(no); no *= np.sign((A - ce) @ no) or 1
        G = np.array([[p + no * x + UP * y for x, y in ((0, 0), (e, .02), (e, ep - .02), (e - .02, ep), (0, ep))] for p in (A, B)]); g = grille(G)
        if (g.normales() @ no).sum() < 0: g.P = g.P[:, ::-1]
        S.append(g)
    m.ajoute(m.mappe(joint(S), tex), 'pierre', L=1)


# ===================================================================== statue de Louis XIV et fontaines
MODELES = '/home/claude/raw/eq_monuments/modeles/'
def modele(nom): return Soupe(np.fromfile(MODELES + nom + '.bin', 'f4').reshape(-1, 3, 3).astype(float), A=60., O=1)


def louis_xiv(m):
    """piédestal de la maquette ; cheval et roi : relevé de la statue équestre de Louis XIV (pattarrian, CC BY 4.0)"""
    m.taille = 2048; m.dens_mur = 110; m.cell = 256; m.k_eq = .8; m.cible = 206; m.nuit = dict(bas=(1.0, .78, .5), haut=(1.0, .8, .56), force=1.6)
    s = m.s; c = s.centres(); lum = np.array([pixels(t)[int(np.clip(u[:, 1].mean(), 0, pixels(t).shape[0] - 1)), int(np.clip(u[:, 0].mean(), 0, pixels(t).shape[1] - 1))].mean() for t, u in zip(s.T, s.U)])
    m.uni('bronze', (92, 104, 94), 9); m.uni('marbre', (212, 206, 194), 5)
    haut = c[:, 1] > 4.98; m.retire(haut & (lum < 150)); 
    i_, inv = soude(s.P.reshape(-1, 3), 2e-3); t3 = inv.reshape(-1, 3)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, lab = connected_components(coo_matrix((np.ones(len(t3) * 2), (np.r_[t3[:, 0], t3[:, 1]], np.r_[t3[:, 1], t3[:, 2]])), shape=(len(i_),) * 2), directed=False); lab = lab[t3[:, 0]]
    bloc = np.zeros(len(s), bool)
    for j in np.unique(lab):
        q = lab == j
        if c[q, 1].max() < 2.6 and np.median(lum[q]) < 95: bloc |= q
    m.retire(bloc | ((c[:, 1] < 2.3) & (lum < 60)))
    for f, K, L in (('louis', 0, 0), ('louis2', 1, 2)):
        q = modele(f).bouge(e=4 * 1.36); q = q.prend(q.P[..., 1].min(1) > .86 * 1.36); q = q.bouge(roty(np.radians(-45 + 2)), (10.62, 5.0 - .87 * 1.36, -3.75)); m.ajoute(q, 'bronze', 'bronze', K=K, L=L)
    # allégories assises de part et d'autre du piédestal
    q = modele('assise').bouge(e=2.25); q = q.prend(q.P[..., 1].min(1) > .24)
    for x, a in ((13.05, 90), (8.2, 270)): m.ajoute(q.bouge(roty(np.radians(a + 200 - 180)), (x, .42, -3.76)), 'bronze', 'bronze', L=1); m.ajoute(boite(x - .75, -.5, -4.8, x + .75, .62, -2.7), 'pierre', 'marbre', L=1)
    # moulures nettes
    from shapely.geometry import box as B
    P = s.P[(c[:, 1] > 1.6) & (c[:, 1] < 3.2) & ~bloc].reshape(-1, 3); x0, x1, z0, z1 = P[:, 0].min(), P[:, 0].max(), P[:, 2].min(), P[:, 2].max()


def eau(m, niveaux, teinte):
    s = m.s; n = s.normales(); c = s.centres(); k = (n[:, 1] > .985) & np.any([np.abs(c[:, 1] - y) < .06 for y in niveaux], axis=0); s.M[k] = IDM['eau']; s.C[k] *= np.array(teinte); return k


def bartholdi(m):
    m.taille = 2048; m.dens_mur = 120; m.cell = 512; m.k_eq = 0; m.cible = 220; m.nuit = dict(bas=(1.0, .82, .58), haut=(1.0, .86, .66), force=1.5)
    s = m.s; k = eau(m, (2.07, 3.47), (.16, .3, .27)); s.O[:] = 1; s.O[k] = 0; s.A[:] = 50
    c = s.centres(); r = (c[:, 1] > 2.2) & ~k; lum = np.array([pixels(t)[int(np.clip(u[:, 1].mean(), 0, pixels(t).shape[0] - 1)), int(np.clip(u[:, 0].mean(), 0, pixels(t).shape[1] - 1))].astype(int) for t, u in zip(s.T, s.U)])
    ch = r & (np.abs(lum[:, 2] - lum[:, 0]) < 22) & (np.hypot(c[:, 0] - 85.5, c[:, 2] + 1096) < 5.2) & (c[:, 1] > 2.7); s.M[ch] = IDM['bronze']; s.C[ch] *= .62


def jacobins(m):
    m.taille = 2048; m.dens_mur = 120; m.cell = 512; m.k_eq = 0; m.cible = 220; m.nuit = dict(bas=(1.0, .84, .6), haut=(1.0, .84, .62), force=1.4)
    k = eau(m, (-.38, .32, 1.735), (.17, .32, .29)); s = m.s; s.O[:] = 1; s.O[k] = 0; s.A[:] = 45


def rampe_saone(m): m.k_eq = .3; m.s.O[:] = 0; m.taille = 1024


# ===================================================================== clocher de la Charité, tour métallique
def clocher_charite(m):
    m.dens_mur = 45; m.cible = 200; m.nuit = dict(bas=(1.0, .74, .42), haut=(1.0, .7, .4), force=1.2); m.uni('pierre', (196, 178, 146), 5)
    s = m.s; h = m.surfs; Q = [q for q in m.F if q.y1 - q.y0 > 12 and q.L > 1.2 and q.L < 9 and m.s.fid[q.idx[0]] < 100000]
    for q in Q: vitres(m, q, .5, -.35, (), .3, .08, .4)
    from shapely.geometry import MultiPoint
    P = s.P[s.fid < 100000].reshape(-1, 3)
    for y, hh, e in ((14.4, .55, .35), (23.3, .6, .5)):
        k = (P[:, 1] > y - 8) & (P[:, 1] < y + .1)
        if k.sum() > 8: ceinture(m, P[k][:, [0, 2]], y, hh, e, tex='pierre', L=0)
    m.redresse.append(redresse.clocher_charite)


def tour_metallique(m):
    """vraie charpente en treillis à la place des photos plaquées"""
    m.k_eq = .3; m.taille = 1024; m.dens_mur = 12; m.uni('acier', (112, 104, 96), 4); m.nuit = dict(bas=(1.0, .7, .4), haut=(1.0, .66, .36), force=1.1); s = m.s; c = s.centres(); n = s.normales()
    tr = [i for i, p in enumerate(IMGS) if p.endswith('63_BT_3.png')][0]; tre = s.T == tr; P = s.P[tre].reshape(-1, 3)
    from shapely.geometry import MultiPoint
    q = P[np.abs(P[:, 1] - 136.3) < .15][:, [0, 2]]; r = np.array(MultiPoint(q).minimum_rotated_rectangle.exterior.coords)[:4]; ce = r.mean(0); r0 = (r - ce) / np.linalg.norm(r - ce, axis=1, keepdims=True); R0 = np.linalg.norm(r - ce, axis=1).mean()
    Y = np.array([130.9, 136.3, 150.4, 169.5, 188.6, 196.3]); Rr = np.array([8.3, 7.2, 5.0, 3.5, 2.75, 1.95]) / 7.2 * R0
    ray = lambda y: np.interp(y, Y, Rr); pt = lambda y, i: np.array([ce[0], y, ce[1]]) + np.array([r0[i][0], 0, r0[i][1]]) * ray(y)
    m.proche_cache(tre); N = [Y[0]]
    while N[-1] < Y[-1] - .5: N.append(min(Y[-1], N[-1] + max(1.9, ray(N[-1]) * .85)))
    S = []; S2 = []
    def b(a, c_, r, L): (S if L == 0 else S2).append(tube([a, c_], r, 4, False, 20))
    for a, d in zip(N[:-1], N[1:]):
        for i in range(4):
            j = (i + 1) % 4; r = .26 if a < 150 else .18
            b(pt(a, i), pt(d, i), r, 1); b(pt(a, i), pt(a, j), r * .55, 1); b(pt(a, i), pt(d, j), r * .45, 1); b(pt(a, j), pt(d, i), r * .45, 1)
            ma, md, mi = (pt(a, i) + pt(a, j)) / 2, (pt(d, i) + pt(d, j)) / 2, (pt(a, i) + pt(d, j) + pt(a, j) + pt(d, i)) / 4
            b(ma, mi, .05, 0); b(mi, md, .05, 0); b((pt(a, i) + pt(d, i)) / 2, mi, .06, 0); b((pt(a, j) + pt(d, j)) / 2, mi, .06, 0)
    m.ajoute(joint(S), 'fer', 'acier', L=0); m.ajoute(joint(S2), 'fer', 'acier', L=0)
    m.uni('feu', (255, 60, 40), 0); m.ajoute(tour([(.35, 0), (.35, .7), (0, .9)], 8).bouge(t=(ce[0], 209.1, ce[1])), 'lumiere', 'feu')
    s.T[s.T < 0] = m.ech['acier']
    m.redresse.append(redresse.tour_metallique)
