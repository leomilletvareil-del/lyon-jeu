"""La planque de Zef : ancien atelier de canut, place Bellevue. Quatre mètres sous plafond, mezzanine, métier à tisser dans un coin, deux croisées sur les toits et le Rhône."""
from gabarits import *
H = 4.05; Y0 = .44; X = 3.62; YF = 8.6; ZM = 2.36; YM = 6.05
CHENE = lambda: mat('chene ancien', '7A5434', .55, tex='Wood049', t=1.3)
CHENE_S = lambda: mat('poutre', '6B4A30', .8, tex='Wood049', t=1.5)
SAPIN = lambda: mat('sapin', 'B98A58', .55, tex='Wood058', t=1.2)
CHAUX = lambda: mat('chaux', 'E9E0CF', .9, tex='Plaster001', t=2.6)
PIERRE = lambda: mat('pierre doree', 'D2BA8C', .9, tex='Bricks083', t=2.7)
BLANC_C = lambda: mat('croisee', 'E4DFD2', .45)
def metier_tisser(x, y, rot):
    """métier à bras au repos : bâti de chêne, ensouples, lisses, mécanique Jacquard et sa chaîne de cartons"""
    b, f = CHENE(), mat('bois poli', '9A6B40', .35, tex='Wood066', t=.9)
    with ici(x, y, rot):
        W, D, T = .86, .62, 2.35
        for sx in (-1, 1):
            for sy in (-1, 1): libre(boite(sx * W - .055, sx * W + .055, sy * D - .055, sy * D + .055, 0, T, b, .008))
            for z in (.32, .86, T - .1): libre(boite(sx * W - .035, sx * W + .035, -D, D, z - .055, z + .055, b, .006))
            libre(boite(sx * W - .03, sx * W + .03, -D - .24, -D, .80, .92, b, .006))
        for z, y0 in ((T - .06, -D), (T - .06, D), (.32, D), (T - .06, 0)): libre(boite(-W, W, y0 - .045, y0 + .045, z - .055, z + .055, b, .006))
        def rouleau(y0, z, r, m, l=W): libre(objet(tour([(0, -l), (r, -l), (r, l), (0, l)], m, 18), 0, y0, z, 0, ry=math.pi / 2))
        rouleau(-D - .16, .88, .05, f); rouleau(-D + .10, .42, .085, mat('etoffe', '7E1F2A', .7, tex='Fabric036', t=.2), W - .12); rouleau(D + .02, .62, .11, mat('chaine fils', 'D9C7A0', .6), W - .12); rouleau(D + .02, .62, .15, b, .02)
        rouge = mat('soie', 'A8323A', .38, tex='Fabric036', t=.12); fil = mat('fils', 'E3D2A8', .5)
        nu([Vector(ici.pile[-1] @ Vector(v)) for v in ((-W + .14, -D - .16, .934), (W - .14, -D - .16, .934), (W - .14, -.16, .945), (-W + .14, -.16, .945))], rouge)
        V, F = [], []
        for k in range(150): u = -W + .15 + k * (2 * W - .3) / 149; i = len(V); V += [(u - .0016, -.16, .946), (u + .0016, -.16, .946), (u + .0016, D, .75), (u - .0016, D, .75)]; F.append((i, i + 1, i + 2, i + 3))
        libre(objet(maillage('nappe fils', V, F, fil), 0, 0, 0))
        for j in range(6): # lisses
            y0 = .02 + j * .055; libre(boite(-W + .08, W - .08, y0 - .008, y0 + .008, 1.22, 1.25, f)); libre(boite(-W + .08, W - .08, y0 - .008, y0 + .008, .62, .65, f)); V, F = [], []
            for k in range(70): u = -W + .12 + k * (2 * W - .24) / 69; i = len(V); V += [(u - .001, y0, .65), (u + .001, y0, .65), (u + .001, y0, 1.22), (u - .001, y0, 1.22)]; F.append((i, i + 1, i + 2, i + 3))
            libre(objet(maillage('lisses', V, F, fil), 0, 0, 0)); [libre(cyl(sx * .5, y0, 1.25, T - .1, .004, fil, 5)) for sx in (-1, 1)]
        libre(boite(-W + .05, W - .05, -.24, -.17, .90, 1.10, f, .008)); [libre(boite(s * (W - .1) - .02, s * (W - .1) + .02, -.22, -.18, 1.1, T - .1, b)) for s in (-1, 1)]   # battant
        # mécanique Jacquard
        libre(boite(-.42, .42, -.26, .30, T, T + .06, b, .006)); [libre(boite(sx * .36 - .03, sx * .36 + .03, sy * .2 - .02, sy * .2 + .04, T + .06, T + .72, b, .005)) for sx in (-1, 1) for sy in (-1, 1)]; libre(boite(-.40, .40, -.22, .26, T + .68, T + .76, b, .006)); libre(boite(-.30, .30, -.16, .20, T + .12, T + .58, mat('fonte metier', '2A2B2C', .5, .5), .01)); [libre(cyl(-.27 + .06 * k, -.18, T + .16, T + .54, .006, LAITON(), 6)) for k in range(10)]; rouleau(-.32, T + .40, .055, f, .33)
        carton = mat('carton perce', 'CBB083', .8); trou = mat('trou', '3A2E20', .9); G = np.random.default_rng(3)
        def carte(p, a, k): # un carton percé ; p = (y, z), a = inclinaison
            o = libre(boite(-.30, .30, -.0015, .0015, -.034, .034, carton)); o.matrix_world = ici.pile[-1] @ Matrix.Translation((0, p[0], p[1])) @ Matrix.Rotation(a, 4, 'X')
            V, F = [], []
            for i in range(26):
                for j in range(4):
                    if G.random() < .46: u, v = -.27 + i * .0216, -.022 + j * .0147; q = len(V); V += [(u - .005, -.0022, v - .005), (u + .005, -.0022, v - .005), (u + .005, -.0022, v + .005), (u - .005, -.0022, v + .005)]; F.append((q, q + 1, q + 2, q + 3))
            if F: t = libre(objet(maillage('trous', V, F, trou), 0, 0, 0)); t.matrix_world = o.matrix_world
        for k in range(17): carte((-.385 - .012 * math.sin(k * .5), T + .36 - k * .076), .05 * math.sin(k * .9), k)
        for k in range(13): z = T - .93 + (k // 1) * .0; carte((-.50 - .05 * (k % 2) - .008 * k, .98 + .012 * k + .035 * (k % 2)), 1.25 if k % 2 else -1.1, k)
        libre(boite(-.34, .34, -.72, -.40, .93, .95, b, .004)); [libre(cyl(s * .29, -.38, T + .1, T + .7, .005, NOIR(), 5)) for s in (-1, 1)]
        o = libre(boite(-.80, .80, -D - .62, -D - .36, .52, .56, b, .008)); [libre(boite(s * .72 - .025, s * .72 + .025, -D - .6, -D - .38, 0, .52, b, .004)) for s in (-1, 1)]   # banquette
        [libre(objet(forme(('nav', k), lambda k=k: tour([(0, -.15), (.012, -.13), (.02, -.05), (.02, .05), (.012, .13), (0, .15)], f, 10)), .1 + .22 * k, -D - .5, .585, .3 * k, rx=math.pi / 2)) for k in range(2)]
    bloc(x - W - .06, x + W + .06, y - D - .30, y + D + .16, 0, 2.3, 'bois', 'metier', rot)
def planque():
    nettoie(); ch, pl = CHAUX(), mat('plinthe', 'CFC4AE', .5); FEN = [(-2.62, -1.22, .46, 3.42), (.92, 2.32, .46, 3.42)]
    # --- gros œuvre
    parquet = mat('plancher', '9C6B41', .5, tex='Planks033A', t=2.6); tom = mat('tomettes', 'A85A3C', .45, tex='Tiles066', t=1.35)
    sol(-X, X, Y0, YM, 0, parquet); sol(-X, 1.25, YM, YF, .0, tom); sol(1.25, X, YM, YF, 0, parquet); libre(boite(-X, 1.25, YM - .03, YM + .03, 0, .008, CHENE()))
    # marques du métier dans le plancher : quatre empreintes et l'usure des pieds
    m = mat('empreinte', '4A3220', .85); [libre(boite(a - .07, a + .07, b - .07, b + .07, .0005, .0016, m)) for a, b in ((.15, 1.35), (1.95, 1.35), (.15, 2.75), (1.95, 2.75))]; libre(boite(.45, 1.65, 1.0, 1.22, .0005, .0012, mat('usure', '7F5533', .35)))
    tr = [(X + a, X + b, c, d) for a, b, c, d in FEN]; mur(-X, Y0, X, Y0, H, ch, tr, plinthe=pl); mur(X, Y0, X, YF, H, ch, plinthe=pl); mur(X, YF, -X, YF, H, ch, [(X - 3.12, X - 2.22, 0, 2.1)], plinthe=pl); mur(-X, YF, -X, Y0, H, PIERRE())
    for a, b, c, d in FEN:
        tableau_baie(a, b, c, d, .10, Y0, ch, CHENE()); libre(boite(a - .03, b + .03, .28, Y0 + .07, c - .05, c, CHENE(), .008)); fenetre(a, b, c, d, .10, BLANC_C(), cols=2, rangs=6, ouvert=0)
        for s, x0 in ((1, a), (-1, b)): # volets intérieurs repliés
            for k in range(2): libre(boite(min(x0 + s * (.018 + .03 * k), x0 + s * (.040 + .03 * k)), max(x0 + s * (.018 + .03 * k), x0 + s * (.040 + .03 * k)), .17, Y0 - .02, c + .03, d - .06, BLANC_C(), .004))
    # plafond à la française
    plafond(-X, X, Y0, YF, H, mat('voliges', 'A57B4E', .8, tex='Planks037A', t=2.2)); po = CHENE_S()
    for k in range(int(2 * X / .37)): x = -X + .2 + k * .37; libre(boite(x - .05, x + .05, Y0, YF, H - .15, H, po, .006))
    for y in (2.55, 5.05, 7.6): libre(boite(-X, X, y - .13, y + .13, H - .45, H - .15, po, .015))
    # --- mezzanine et son escalier
    libre(boite(-X, X, YM - .02, YM + .12, ZM - .20, ZM - .035, po, .01)); [libre(boite(x - .04, x + .04, YM + .1, YF, ZM - .17, ZM - .035, po, .005)) for x in np.arange(-X + .25, 1.3, .48)]; plafond(-X, 1.26, YM, YF, ZM - .034, SAPIN()); libre(boite(1.2, 1.26, YM + .12, YF, ZM - .20, ZM, po, .008)); sol(-X, 1.26, YM - .02, YF, ZM, mat('plancher haut', 'B58B5C', .45, tex='WoodFloor062', t=1.8)); libre(boite(-X, 1.26, YM - .045, YM - .02, ZM - .19, ZM + .012, po, .004)); libre(boite(1.14, 1.26, YM - .02, YM + .1, 0, ZM - .2, po, .008))
    marches(.52, 1.22, 3.42, 5.98, 0, ZM, CHENE(), 11); garde_corps([(-X + .02, YM + .02), (.46, YM + .02)], ZM, CHENE(), h=.95); garde_corps([(1.23, YM + .02), (1.23, YF - .02)], ZM, CHENE(), h=.95)
    # --- coin nuit, là-haut
    with ici(0, 0, 0, ZM):
        libre(boite(-3.35, -1.35, 6.75, 8.3, .0, .16, SAPIN(), .01)); q = libre(boite(-3.30, -1.40, 6.80, 8.25, .16, .36, mat('matelas', 'E8E2D4', .9, tex='Fabric036', t=.4), .05)); 
        n, V, F = 26, [], []; G = np.random.default_rng(4)
        for j in range(n):
            for i in range(n): u, v = i / (n - 1), j / (n - 1); z = .40 + .035 * math.sin(u * 9 + v * 4) * math.sin(v * 7 + 1) + .02 * math.sin(u * 23 + v * 17); bo = max(0, abs(v - .5) * 2 - .86) / .14; bx = max(0, (u - .86) / .14); z -= .22 * bo ** 1.6 + .20 * bx ** 1.6; V.append((-2.95 + 1.62 * u + .05 * bx, 6.74 + 1.56 * v, z))
        F = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]; libre(objet(maillage('couette', V, F, mat('couette', '3E5A62', .95, tex='Fabric036', t=.35), lisse=True), 0, 0, 0))
        [coussin(-3.02, y, .42, .62, .42, c, 90, -.9) for y, c in ((7.15, 'E9E3D6'), (7.85, 'C9793F'))]; met('Table Lamp/4', -.95, 8.25, .30, 0, h=.42, sans=1); libre(boite(-1.2, -.7, 8.05, 8.45, 0, .30, SAPIN(), .008)); lampe(-.95, 8.22, .62, 9, 'FFC58A', r=.05)
        with ici(.35, 8.6): etagere(1.4, 1.0, .26, 3, SAPIN(), [livres(), livres(), boites('douces')], z0=.02, dos=False)
        tapis(-.7, 7.0, 1.1, .7, persan(4, 768, 480, (44, 66, 70), (150, 84, 52)), 90, 0, frange=False); affiche(-2.4, YF - .01, 1.02, .62, .82, im_toile(9, 384, 512, 'paysage')); G2 = [(-3.4 + .35 * k, 1.15 + .10 * math.sin(k * 1.4)) for k in range(14)]
    # --- cuisine sous la mezzanine
    zinc = mat('zinc plan', '9EA3A4', .34, .85); vert = mat('meuble vert', '3F5A4C', .5); fa = mat('faience', 'F0EEE6', .16, tex='Tiles107', t=.9); nu([(-.55, YF - .006, .92), (-X, YF - .006, .92), (-X, YF - .006, 1.52), (-.55, YF - .006, 1.52)], fa); nu([(-X + .006, YF, .92), (-X + .006, 6.55, .92), (-X + .006, 6.55, 1.52), (-X + .006, YF, 1.52)], fa)
    for a, b in ((-3.0, -2.42), (-2.42, -1.84), (-1.18, -.6)): boite(a + .003, b - .003, YF - .56, YF - .02, .08, .88, vert, .004)['bloc'] = 1; libre(boite(a + .03, b - .03, YF - .578, YF - .56, .12, .84, mat('facade verte', '486556', .45), .006)); libre(boite((a + b) / 2 - .06, (a + b) / 2 + .06, YF - .60, YF - .585, .74, .752, LAITON(), .003))
    boite(-X, -3.0, 6.55, YF - .02, .08, .88, vert, .004)['bloc'] = 1; [libre(boite(-3.0, -2.982, y, y + .60, .12, .84, mat('facade verte', '486556', .45), .006)) for y in (6.58, 7.2)]; libre(boite(-X, -2.97, 6.52, YF, .88, .92, zinc, .006)); libre(boite(-2.97, -1.82, YF - .6, YF, .88, .92, zinc, .006)); libre(boite(-1.2, -.56, YF - .6, YF, .88, .92, zinc, .006)); met('Freestanding Gas Range/2', -1.51, YF - .32, 0, 0, l=.58, q=1.4, bloc=1)
    libre(boite(-2.78, -2.26, YF - .50, YF - .12, .905, .925, mat('email evier', 'F4F2EC', .12), .008)); libre(boite(-2.74, -2.30, YF - .46, YF - .16, .915, .927, mat('fond evier', 'D9D6CC', .2), .004)); met('Kitchen Sink Faucet/7', -2.52, YF - .11, .92, 0, h=.3, sans=1); etagere_murale(-1.75, YF, 1.62, 2.6, .24, CHENE(), lambda a, b, p, z, h: [met(k, a + u, -.12, z, r, h=hh, sans=1, q=.8) for k, u, r, hh in (('Mason Jar/1', .08, 0, .17), ('Mason Jar/2', .22, 0, .2), ('Teapot/2', .48, 40, .16), ('Mixing Bowl/1', .82, 0, .12), ('Coffee Mug/1', 1.12, 200, .09), ('Coffee Mug/4', 1.25, 120, .09), ('Vase/5', 1.55, 0, .26), ('Glass Jar with Clamp Lid/1', 1.8, 0, .16), ('Glass Jar with Clamp Lid/2', 1.96, 0, .19), ('Pepper Mill/1', 2.2, 0, .2))])
    etagere_murale(-1.75, YF, 2.0, 2.6, .24, CHENE(), series(['Dinner Plate/1', 'Soup Bowl/1', 'Dutch Oven/1', 'Casserole Dish/1', 'Mixing Bowl/2'], .36, l=.24)); met('Stovetop Moka Pot/1', -1.64, YF - .42, .915, 30, h=.2, sans=1); met('Saucepan/1', -1.38, YF - .2, .915, 200, l=.32, sans=1); met('Cutting Board/1', -3.32, 7.0, .925, 80, l=.4, sans=1); met('Bread Box/1', -3.32, 7.75, .92, 90, l=.36, sans=1); met('Refrigerator/5', -.2, YF - .36, 0, 0, h=1.42, q=.5, bloc=1); met('Colander/1', -3.3, 8.2, .92, 0, l=.24, sans=1)
    [ampoule(x, 7.35, 1.86, 15, r=.035, fil=ZM - .04) for x in (-2.7, -1.2)]
    # --- table et chaises
    met('Dining Table/10', -1.7, 5.05, 0, 0, l=.86, bloc=1); met('Dining Chair/8', -1.7, 4.25, 0, 176, h=.88); met('Dining Chair/4', -2.55, 5.1, 0, -82, h=.95); met('Dining Chair/1', -.88, 5.2, 0, 112, h=.86); z = .745; met('Coffee Mug/1', -1.55, 4.95, z, 30, h=.09, sans=1); met('Wine Bottle/3', -1.92, 5.2, z, 0, h=.31, sans=1); met('Drinking Glass/1', -1.78, 5.0, z, 0, h=.12, sans=1); met('Decorative Bowl/1', -1.62, 5.28, z, 0, l=.24, sans=1); [met('Lemon/1', -1.62 + a, 5.28 + b, z + .06, a * 900, h=.055, sans=1) for a, b in ((0, 0), (.05, .03), (-.04, .04))]
    met('Pendant Light/4', -1.7, 5.05, 1.82, 0, l=.42, sans=1); libre(cyl(-1.7, 5.05, 2.3, H - .45, .004, NOIR(), 5)); lampe(-1.7, 5.05, 1.84, 46, 'FFC98F', r=.05)
    # --- coin salon, dans la lumière des croisées
    tapis(.35, 1.95, 3.0, 2.0, persan(1), 0); cuir = met('Sofa/6', .3, 3.02, 0, 0, l=2.05, c=None, q=1.3, bloc=1); coussin(-.35, 2.72, .46, .46, .42, 'C9793F', 8, -.42); coussin(.95, 2.74, .46, .42, .40, '3E5A62', -14, -.45); met('Coffee Table/9', .15, 1.75, 0, 20, l=.72, bloc=1, mat='bois'); met('Armchair/3', 2.35, 1.55, 0, -64, h=.84, q=2); met('Coffee Mug/4', .05, 1.62, .42, 60, h=.09, sans=1); [objet(petit(.16, .23, .022, OBJ(.6), .002), .28, 1.86, .42 + .023 * k, .3 + .35 * k, c=c)
     for k, c in enumerate(('8C2F2B', 'E8E0CC', '24425C'))]
    met('Floor Lamp/3', 1.72, 3.05, 0, 0, h=1.55); lampe(1.72, 3.05, 1.36, 30, 'FFC58A', r=.10); met('Skateboard/1', -1.25, 3.0, 0, 78, l=.78, sans=1)
    metier_tisser(-2.55, 1.78, -90 + 90)
    # --- mur de droite : bureau, radio, étagère, vélo
    pin = SAPIN(); boite(2.98, 3.58, 2.55, 4.05, .72, .755, CHENE(), .006)['bloc'] = 1; [libre(boite(a, b, c, d, 0, .72, FER(), .004)) for a, b, c, d in ((3.0, 3.03, 2.58, 2.61), (3.53, 3.56, 2.58, 2.61), (3.0, 3.03, 3.99, 4.02), (3.53, 3.56, 3.99, 4.02), (3.0, 3.56, 2.585, 2.605), (3.0, 3.56, 3.995, 4.015))]; met("Banker's Desk Lamp/1", 3.36, 2.78, .755, -90, h=.36, sans=1); lampe(3.24, 2.78, 1.02, 8, 'FFD9A0', r=.04); met('Laptop/1', 3.24, 3.3, .755, -86, l=.33, sans=1); met('Dining Chair/2', 2.62, 3.32, 0, 82, h=.82); met('Vintage Radio/1', 3.36, 3.8, .755, -90, l=.4, sans=1, q=.6)
    bouchon = mat('panneau liege', 'B9824E', .95, tex='Cork001', t=.6); tableau(X - .005, 3.3, 1.62, 1.35, .86, bouchon, CHENE(), 'd'); G = random.Random(5)
    for k in range(17): u, v = G.uniform(-.58, .58), G.uniform(-.33, .33); l, h = G.choice(((.10, .15), (.15, .10), (.21, .15), (.09, .09))); o = tableau(X - .012 - .001 * k, 3.3 + u, 1.62 + v, l, h, G.choice([mat(None, c, .7) for c in ('F2ECDC', 'E9D9A8', 'D9E3E0', 'F4F1EA')] + [im_toile(20 + k, 128, 96)]), None, 'd', ep=.006)
    [libre(objet(tour([(0, 0), (.006, 0), (.006, .012), (0, .012)], mat(None, 'B8281E', .4), 6), X - .035, 3.3 + G.uniform(-.55, .55), 1.62 + G.uniform(-.3, .36), 0, ry=-math.pi / 2)) for _ in range(12)]
    with ici(X - .02, 5.35, -90): etagere(1.5, 2.45, .30, 6, CHENE(), [livres(), melange(boites('vives'), livres()), livres(), boites('sombres'), livres(), bouteilles()], z0=.1, dos=False)
    bloc(3.28, 3.6, 4.6, 6.1, 0, 2.45); bloc(.52, 1.22, 4.4, 5.95, .9, 2.3)
    libre(met('Bicycle/3', 3.30, 7.05, .0, 90, h=.98, q=.9)); bloc(3.05, 3.6, 6.2, 7.9, 0, 1.0, 'metal'); met('Hall Tree Bench/1', 0, 0, -20, 0, sans=1) if False else None; met('Coat Rack/2', 2.02, YF - .03, 1.55, 0, l=.8, sans=1); [objet(vetement(k, g), x, YF - .12, 1.56, .2, 1, c=c) for k, g, x, c in (('manteau', 1, 1.78, '2A3A52'), ('manteau', 2, 2.12, 'B8863C'), ('chemise', 3, 2.36, '7E2F3B'))]; [met('Motorcycle Helmet/1', 1.6, YF - .3, .0, 200, h=.28, sans=1)]
    with ici(-2.67, YF, 0): pass
    porte(2.67, YF - .02, 0, .86, 2.06, 'B9AE98'); met('Storage Basket/1', .1, 5.55, 0, 0, h=.34, sans=1) if False else None; met('Home Safe/9', .90, 5.35, 0, 180, h=.62, bloc=1, nom='coffre'); met('Hard-Shell Suitcase/3', .3, 5.3, 0, 200, h=.55, bloc=1)
    # verdure, cadres
    for x, y, h, k, c in ((-3.28, .72, 1.35, 1, 'B8562F'), (3.22, .86, 1.75, 2, 'D9CDB4'), (-.05, .78, .8, 0, '6B6F5A')): objet(plante(k, h, (.40, .12)), x, y, 0, .7, c=c)
    [objet(plante(3, .34, (.16, .05)), x, .30, .46, k, .8, c='B8562F') for k, x in enumerate((-2.42, 1.12, 1.9))]; affiche(X - .01, 1.95, 1.9, .5, .7, im_toile(14, 384, 512, 'champ'), 'd'); affiche(X - .01, 1.55, 2.62, .42, .32, im_toile(33, 256, 192, 'lignes'), 'd'); affiche(X - .01, 6.9, 2.0, .8, .56, im_toile(21, 512, 384, 'paysage'), 'd')
    met('Acoustic Guitar/2', 1.62, .74, .0, 14, h=1.0, sans=1); met('Record Player/3', 2.62, .74, .46, 0, l=.44, sans=1) if False else None
    [libre(boite(-.62, .32, Y0 + .02, Y0 + .34, 0, .42, CHENE(), .01))]; met('Record Player/1', -.18, Y0 + .2, .42, 0, l=.40, sans=1, q=.7); [objet(petit(.315, .004, .315, OBJ(.5), .0005), -.55 + .012 * k, Y0 + .18, .06, c=pris('livres')) for k in range(0)]
def ciel(d):
    """ciel de décembre au matin vers l'est, puis les toits et la plaine"""
    h = d[:, 2]; c = np.where(h[:, None] > 0, np.array([.62, .74, .95]) * (1 - np.clip(h, 0, 1))[:, None] ** .4 + np.array([.55, .40, .20]) * np.exp(-np.maximum(h, 0) * 7)[:, None], np.array([.24, .21, .18]) * (1 + .4 * np.clip(-h, 0, 1))[:, None]); return (c * 1.25).astype(np.float32)
SOLEIL = np.array([.352, -.873, .342])   # 9 h dans le jeu (jour 240 de LUMIÈRE), repère du lieu; SOLEIL /= np.linalg.norm(SOLEIL)
def fenetres(): return [((b, .13, c), (a - b, 0, 0), (0, 0, d - c)) for a, b, c, d in ((-2.57, -1.27, .52, 3.37), (.97, 2.27, .52, 3.37))]
def ciel(d):
    """ciel de décembre au matin vers l'est, puis les toits et la plaine"""
    h = d[:, 2]; c = np.where(h[:, None] > 0, np.array([.62, .74, .95]) * (1 - np.clip(h, 0, 1))[:, None] ** .4 + np.array([.55, .40, .20]) * np.exp(-np.maximum(h, 0) * 7)[:, None], np.array([.24, .21, .18]) * (1 + .4 * np.clip(-h, 0, 1))[:, None]); return (c * 1.25).astype(np.float32)
SOLEIL = np.array([.352, -.873, .342])   # 9 h dans le jeu (jour 240 de LUMIÈRE), repère du lieu; SOLEIL /= np.linalg.norm(SOLEIL)
def fenetres(): return [((b, .13, c), (a - b, 0, 0), (0, 0, d - c)) for a, b, c, d in ((-2.57, -1.27, .52, 3.37), (.97, 2.27, .52, 3.37))]
PLAN = dict(H=H, sols=[[-X, X, Y0, YF, 0, 0, '', 'parquet'], [.52, 1.22, 3.42, 6.03, 0, ZM, 'y', 'bois'], [-X, 1.26, YM - .02, YF, ZM, ZM, '', 'parquet']], plafonds=[[-X, X, Y0, YF, H, 'poutres'], [-X, 1.26, YM, YF, ZM - .04, 'bois']],
    murs=[[X, Y0, -X, Y0, 0, H, 'enduit'], [X, YF, X, Y0, 0, H, 'enduit'], [-X, YF, X, YF, 0, H, 'enduit'], [-X, Y0, -X, YF, 0, H, 'pierre'], [-X, YM, .46, YM, ZM, ZM + .95, 'bois'], [1.24, YM, 1.24, YF, ZM, ZM + .95, 'bois'], [.50, 3.7, .50, 6.0, .4, ZM + .9, 'bois'], [1.24, 3.7, 1.24, 6.0, .4, ZM + .9, 'bois']], lampes=[[-1.7, 5.05, 1.84, 4, 7], [1.72, 3.05, 1.36, 3, 6]],
    points=dict(porte=[2.67, 7.9, 0, 180], dedans=[2.55, 7.0, 0, 180], lit=[-1.0, 7.3, ZM, -90], garde_robe=[2.05, 7.8, 0, 0], salle_de_bain=[.75, 7.9, 0, -60], cuisine=[-1.9, 7.55, 0, 0], table=[-.95, 4.4, 0, -50], canape=[.35, 2.25, 0, 180], bureau=[2.55, 3.95, 0, 110], radio=[2.62, 4.1, 0, 110], fenetre=[-.35, 1.25, 0, 180], coffre=[.0, 5.35, 0, 90], metier=[-1.35, 1.75, 0, -90], cachette=[1.05, 2.05, 0, 180]),
    ambiance=dict(couleur=[1, .9, .78], lumiere=.35, jour=.2, lampes='soir', soleil=[float(v) for v in SOLEIL]), cadrages={'0': dict(de=[-3.0, 6.9, 1.62], vers=[1.5, .6, 1.35], fov=60, ambiance='matin'), '1': dict(de=[3.0, .95, 1.6], vers=[-1.6, 7.4, 1.6], fov=62, ambiance='matin'), '2': dict(de=[2.5, 5.0, 1.7], vers=[-2.4, 1.2, 1.3], fov=62, ambiance='matin'), '3': dict(de=[.2, 4.0, 1.75], vers=[-.2, -8, 1.2], fov=60, ambiance='matin'), 'soir': dict(de=[-3.0, 6.9, 1.62], vers=[1.5, .6, 1.35], fov=68, ambiance='nuit')})
if __name__ == '__main__':
    brouillon = '--brouillon' in sys.argv; planque(); s = bpy.data.lights.new('soleil', 'SUN'); s.energy = 3.4; s.color = (1, .82, .60); s.angle = .018; o = bpy.data.objects.new('soleil', s); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector(-SOLEIL).to_track_quat('-Z', 'Y').to_euler(); o['groupe'] = 'soleil'
    S = Soupe(.45 if brouillon else .8, garde=lambda o: not o.hide_render); c = Cuisson('planque', S, dens=16 if brouillon else 34, cote=1024, fenetres=fenetres(), ciel=ciel, rayons=40 if brouillon else 96); c.eclaire()
    for k in (sys.argv[sys.argv.index('--vues') + 1].split(',') if '--vues' in sys.argv else ['0', '1']): v = PLAN['cadrages'][k]; c.apercu(f'/tmp/planque_{k}.jpg', v['de'], v['vers'], v['fov'], 960, 540, dict(jour=0., lampes=1., soleil=0.) if v['ambiance'] == 'nuit' else dict(jour=1., lampes=.35, soleil=1.))
    if not brouillon: from paquet_lieu import ecrit; ecrit(c, {**PLAN, 'plus': BLOCS}, (0., 3.2, 1.7), (-X, Y0, 0, X, YF, H), ouvert=True)
