"""Produits d'épicerie inventés : une planche de 64 étiquettes peintes, et des boîtes, bouteilles, conserves et sachets qui les portent."""
from gabarits import *
from PIL import Image, ImageDraw, ImageFont
NOMS = ['Canut Cola', 'Gratton d’Or', 'Pralinette', 'Bugnes Dorées', 'Quenellou', 'Thé des Pentes', 'Fourvière Bio', 'Grand Café Sala', 'Gone Chips', 'Biscuits Ainay', 'La Vorgine', 'Sirop Bellevue', 'Riz du Rhône', 'Pâtes Croix-Paquet', 'Miel des Monts', 'Rosette Colbert', 'Soda Tilsitt', 'Confiture Zélie', 'Moutarde Voraces', 'Huile du Gourguillon', 'Lessive Batillonne', 'Savon Perrache', 'Papier Doux Doux', 'Purée Express', 'Soupe du Soir', 'Lait Clair', 'Cacao Terreaux', 'Céréales Hop', 'Maïs Soleil', 'Thon Saône', 'Pois Mignons', 'Tomate Entière', 'Sel de Mer', 'Farine Blanche', 'Sucre Roux', 'Eau de Neyret', 'Limonade Gaston', 'Bière des Canuts', 'Jus Matinal', 'Croquettes Matou', 'Pâtée Médor', 'Éponge Plus', 'Piles Volta 9', 'Ampoule Clair', 'Bonbons Papillotes', 'Gomme Fraîche', 'Chocolat Noir Vif', 'Nougat Tendre', 'Olives Vertes', 'Cornichons Fins', 'Vinaigre Vieux', 'Poivre Long', 'Tisane Dodo', 'Crackers Sésame', 'Galettes Beurre', 'Compote Pomme', 'Yaourt Vrai', 'Fromage Frais', 'Jambon Coupé', 'Raviolis Fins', 'Couscous Fin', 'Lentilles Vertes', 'Haricots Rouges', 'Épices Douces']
CL, CH, N = 160, 200, 8
def police(k, t):
    d = '/home/claude/raw/eq_boutiques/polices/'; L = sorted(f for f in os.listdir(d) if f.endswith('.ttf')) if os.path.isdir(d) else []; return ImageFont.truetype(d + L[k % len(L)], t) if L else ImageFont.load_default(t)
_pl = None
def planche():
    global _pl
    if _pl: return _pl
    im = Image.new('RGB', (CL * N, CH * N)); g = random.Random(12); PAL = [('C8232C', 'FFF4DC'), ('1F5FA8', 'FFFFFF'), ('F2B705', '3A2208'), ('2E7D4F', 'FFF7E0'), ('F4EBD9', '8C2A20'), ('5B2A6E', 'F7D65A'), ('E8641B', 'FFFFFF'), ('F7F7F2', '1F4E79'), ('16181C', 'E8B64A'), ('8FC1D9', '16324F'), ('D94F70', 'FFFFFF'), ('6E4A2A', 'F6E3B8')]
    for k in range(64):
        x, y = k % N * CL, k // N * CH; a, b = PAL[(k * 7 + k // 8) % len(PAL)]; d = ImageDraw.Draw(im); A, B = tuple(int(a[i:i + 2], 16) for i in (0, 2, 4)), tuple(int(b[i:i + 2], 16) for i in (0, 2, 4)); d.rectangle((x, y, x + CL, y + CH), fill=A); m = tuple(int(A[i] * .55 + B[i] * .45) for i in range(3)); t = k % 6
        if t == 0: d.ellipse((x + 22, y + 70, x + CL - 22, y + 186), fill=m); d.ellipse((x + 38, y + 86, x + CL - 38, y + 170), fill=B)
        elif t == 1: [d.polygon([(x + 12, y + 120 + 24 * i), (x + CL - 12, y + 96 + 24 * i), (x + CL - 12, y + 108 + 24 * i), (x + 12, y + 132 + 24 * i)], fill=(B, m)[i % 2]) for i in range(3)]
        elif t == 2: d.rectangle((x + 12, y + 78, x + CL - 12, y + 150), fill=B); d.rectangle((x + 12, y + 158, x + CL - 12, y + 166), fill=m)
        elif t == 3: [d.ellipse((x + 20 + 30 * (i % 4), y + 90 + 34 * (i // 4), x + 46 + 30 * (i % 4), y + 116 + 34 * (i // 4)), fill=(B, m)[i % 3 > 0]) for i in range(12)]
        elif t == 4: d.polygon([(x + CL / 2, y + 74), (x + CL - 20, y + 180), (x + 20, y + 180)], fill=B); d.ellipse((x + 60, y + 118, x + 100, y + 158), fill=A)
        else: d.rectangle((x, y + 128, x + CL, y + CH), fill=B); d.ellipse((x + 48, y + 92, x + 112, y + 156), fill=m)
        L = NOMS[k].split(' '); L = [' '.join(L[:-1]), L[-1]] if len(L) > 1 else L
        for i, tx in enumerate(L):
            s = 34
            while s > 12 and d.textlength(tx, font=police(k, s)) > CL - 26: s -= 2
            d.text((x + CL / 2, y + 24 + 30 * i), tx, font=police(k, s), fill=B, anchor='mm')
        d.text((x + CL - 12, y + CH - 10), g.choice(('250 g', '500 g', '1 L', '33 cl', '75 cl', '6 pièces', '1 kg')), font=police(4, 13), fill=(B if t != 5 else A), anchor='rs')
    p = f'{TMP}planche_produits.png'; im.save(p); _pl = bpy.data.images.load(p); return _pl
M_P = lambda: mat('produits', 'FFFFFF', .42, img=planche()); M_PM = lambda: mat('produits mats', 'FFFFFF', .7, img=planche())
def cellule(k, u0=0., u1=1., v0=0., v1=1.):
    x, y = k % N, k // N; a, b = (x + .02 + .96 * u0) / N, (x + .02 + .96 * u1) / N; c, d = 1 - (y + .98 - .96 * v0) / N, 1 - (y + .98 - .96 * v1) / N; return a, b, c, d
def boite_p(k, l, p, h, m=None):
    """paquet : face avant (-y) = étiquette entière, côtés = bord de l'étiquette"""
    def f():
        V = [(x * l / 2, y * p / 2, z * h) for z in (0, 1) for y in (-1, 1) for x in (-1, 1)]; a, b, c, d = cellule(k); e, e2, g, g2 = cellule(k, .0, .05, .0, 1.); t = cellule(k, .3, .7, .0, .02); F = [(0, 1, 5, 4), (1, 3, 7, 5), (2, 0, 4, 6), (4, 5, 7, 6)]; uv = [(a, c), (b, c), (b, d), (a, d), (e, g), (e2, g), (e2, g2), (e, g2), (e, g), (e2, g), (e2, g2), (e, g2), (t[0], t[2]), (t[1], t[2]), (t[1], t[3]), (t[0], t[3])]; return maillage('pq', V, F, m or M_PM(), uv)
    return forme(('pq', k, round(l, 3), round(p, 3), round(h, 3)), f)
def conserve(k, r=.037, h=.11, metal=True):
    def f():
        n = 12; V, F, uv = [], [], []; a, b, c, d = cellule(k)
        for i in range(n + 1): t = 2 * math.pi * i / n + math.pi / 2; V += [(r * math.cos(t), r * math.sin(t), h * .06), (r * math.cos(t), r * math.sin(t), h * .94)]
        for i in range(n): q = (.5 + (i / n * 2 - 1) * .5) % 1; F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)); u = lambda j: a + (b - a) * abs(((j / n) * 2) % 2 - 1 if j / n > .5 else 1 - 2 * j / n); u0, u1 = a + (b - a) * (i / n * 2 % 1), a + (b - a) * ((i / n * 2 % 1) + 2 / n); uv += [(u0, c), (u1, c), (u1, d), (u0, d)]
        me = maillage('cv', V, F, M_P(), uv, lisse=True); return fond([me, tour([(0, 0), (r * 1.02, 0), (r * 1.02, h * .06), (r, h * .06)], INOX(), 12), tour([(r, h * .94), (r * 1.02, h * .94), (r * 1.02, h), (r * .9, h), (r * .9, h * .975), (0, h * .975)], INOX(), 12)])
    return forme(('cv', k, r, h), f)
def flacon(k, verre='4A6B3A', h=.30, r=.036, bouchon='C8372D'):
    """bouteille à étiquette"""
    def f():
        c = mat(None, verre, .1, vernis=.6); q = tour([(0, 0), (r, 0), (r, h * .58), (r * .55, h * .74), (r * .36, h * .82), (r * .36, h * .93)], c, 12); t = tour([(r * .42, h * .92), (r * .42, h), (0, h)], mat(None, bouchon, .4), 10); n = 8; V, F, uv = [], [], []; a, b, c0, d = cellule(k); R1 = r * 1.015
        for i in range(n + 1): w = -math.pi / 2 - 1.15 + 2.3 * i / n; V += [(R1 * math.cos(w), R1 * math.sin(w), h * .12), (R1 * math.cos(w), R1 * math.sin(w), h * .5)]
        for i in range(n): F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)); u0, u1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; uv += [(u0, c0), (u1, c0), (u1, d), (u0, d)]
        return fond([q, t, maillage('et', V, F, M_PM(), uv, lisse=True)])
    return forme(('fl', k, verre, round(h, 3), bouchon), f)
VERRES = [('4A6B3A', 'C8372D'), ('5A2E12', 'D9A441'), ('9FC4CE', '1F5FA8'), ('E8D9A8', 'F2B705'), ('C8402A', 'FFFFFF'), ('26140C', 'B9B9B9')]
def rayon(genre='tout', rangs=2, plein=.96):
    """garnit une tablette (repère local : dos en y = 0, face vers -y)"""
    def f(x0, x1, prof, z, h):
        x = x0
        while x < x1 - .05:
            k = RND.randrange(64); t = RND.random(); g = genre if genre != 'tout' else ('boite' if t < .55 else 'conserve' if t < .78 else 'flacon'); n = RND.randint(2, 4)
            if g == 'boite': l, p, hh = RND.choice(((.13, .06, .19), (.19, .07, .27), (.10, .05, .14), (.16, .08, .11), (.09, .09, .20))); hh = min(hh, h - .02); me = boite_p(k, l, p, hh); pas = l + .006
            elif g == 'conserve': hh = min(RND.choice((.11, .11, .075, .14)), h - .02); me = conserve(k, .037, hh); pas = .078; p = .075
            else: v, b = RND.choice(VERRES); hh = min(RND.choice((.24, .30, .32)), h - .02); me = flacon(k, v, hh, .036, b); pas = .078; p = .075
            if RND.random() > plein: x += pas * n; continue
            for _ in range(n):
                if x + pas > x1: break
                for r in range(rangs if g != 'boite' else 1):
                    y = -prof + .02 + p / 2 + r * (p + .008)
                    if y > -.01 or RND.random() < .03: continue
                    libre(objet(me, x + pas / 2 + RND.uniform(-.003, .003), y + RND.uniform(-.006, .004), z, RND.uniform(-.05, .05)))
                    if hh < h * .45 and g != 'flacon' and RND.random() < .8: libre(objet(me, x + pas / 2, y, z + hh + .001, RND.uniform(-.07, .07)))
                x += pas
            x += .008
    return f
def gondole(x, y, rot, l, n=4, h=1.55, prof=.40, garni=None, c='E9EAE6', tete=True, fond=True):
    """gondole de magasin à un côté : montants, tablettes, réglettes de prix"""
    m, rail = mat('tole blanche', c, .35, .15), mat('reglette', 'F2C71B', .4)
    with ici(x, y, rot):
        fond and libre(boite(-l / 2, l / 2, -.02, 0, .0, h, m, .002)); [libre(boite(s * l / 2 - .015, s * l / 2 + .015, -.05, .0, 0, h, m, .002)) for s in (-1, 1)]; libre(boite(-l / 2, l / 2, -prof - .02, 0, 0, .13, m, .003))
        for k in range(n):
            z = .14 + (h - .18) * k / n; pr = prof - .012 * k; libre(boite(-l / 2, l / 2, -pr, 0, z - .012, z, m, .002)); libre(boite(-l / 2, l / 2, -pr - .012, -pr, z - .034, z + .006, rail, .001)); [libre(boite(u, u + .055, -pr - .015, -pr - .012, z - .030, z + .003, mat('prix', 'FBFBF6', .6))) for u in np.arange(-l / 2 + .06, l / 2 - .08, .27)]
            (garni or rayon())(-l / 2 + .02, l / 2 - .02, pr, z + .001, (h - .18) / n - .03)
