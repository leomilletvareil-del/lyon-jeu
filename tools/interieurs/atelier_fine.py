"""L'atelier de Fine, 7 rue Saint-Georges : neuf pianos dont un vrai, la Comtesse ; toutes les pendules arrêtées ; un lit derrière un paravent. Une voûte du Vieux Lyon."""
from gabarits import *
from bouchon import dehors, rue_floue
W, D, H, Y0, ZS = 3.45, 9.7, 3.75, .42, 2.05
PIERRE = lambda: mat('pierre voute', 'D9C49A', .9, tex='Bricks083', t=2.5)
ENDUIT = lambda: mat('enduit voute', 'EADFC8', .9, tex='Plaster003', t=2.6)
def voute(x0, x1, y0, y1, zs, zt, m, n=18):
    """berceau en anse de panier, vu de dessous"""
    a, c = (x1 - x0) / 2, (x0 + x1) / 2; P = [(c - a * math.cos(math.pi * k / n), zs + (zt - zs) * math.sin(math.pi * k / n)) for k in range(n + 1)]; V, F = [], []
    for y in (y0, y1): V += [(x, y, z) for x, z in P]
    F = [(k, k + 1, n + 1 + k + 1, n + 1 + k) for k in range(n)]; libre(objet(maillage('voute', V, F, m, lisse=False), 0, 0, 0)); return P
def tympan(P, y, zs, m, vers=1):
    """mur en demi-lune au bout de la voûte ; vers = 1 : on le voit depuis y plus grand"""
    c = (sum(p[0] for p in P) / len(P), y, zs); V = [c] + [(x, y, z) for x, z in P]; F = [(0, k + 1, k + 2) if vers < 0 else (0, k + 2, k + 1) for k in range(len(P) - 1)]; libre(objet(maillage('tympan', V, F, m), 0, 0, 0))
def piano_ouvert(x, y, rot, bois='4A2014', clavier=True):
    """piano droit sans son panneau : cadre de fonte dorée, cordes croisées, marteaux de feutre"""
    b, orr, ac, cu, fe, bo = mat(None, bois, .22, tex='Wood067', t=.9, vernis=.5), mat('cadre fonte doree', 'B68A3E', .38, .85), mat('cordes acier', 'C9CCCE', .3, 1), mat('cordes cuivre', 'B0683A', .35, 1), mat('feutre blanc', 'EEE9DC', .95), mat('table harmonie', 'C79A5E', .5, tex='Wood058', t=.7); W2, HP, P = .74, 1.30, .60
    with ici(x, y, rot):
        [libre(boite(s * W2 - .02, s * W2 + .02, -P, 0, 0, HP, b, .006)) for s in (-1, 1)]; libre(boite(-W2, W2, -.03, 0, .1, HP, b)); libre(boite(-W2, W2, -P + .02, -.02, .08, .11, b)); libre(boite(-W2 - .03, W2 + .03, -.36, .0, HP, HP + .03, b, .006)); q = libre(boite(-W2 - .03, W2 + .03, -.30, 0, 0, .025, b, .006)); q.matrix_world = ici.pile[-1] @ Matrix.Translation((0, -.05, HP + .04)) @ Matrix.Rotation(math.radians(-78), 4, 'X') @ Matrix.Translation((0, -.15, 0))
        libre(boite(-W2 + .02, W2 - .02, -.08, -.05, .14, HP - .02, bo)); 
        for u in (-.70, -.42, -.12, .20, .50, .70): libre(boite(u - .014, u + .014, -.125, -.085, .16, HP - .05, orr, .006))
        libre(boite(-.71, .71, -.13, -.085, HP - .20, HP - .05, orr, .012)); libre(boite(-.71, .71, -.13, -.085, .15, .25, orr, .012)); [libre(cyl(u, -.13, HP - .16 + .035 * (k % 3), HP - .152 + .035 * (k % 3), .0045, ac, 5)).__setattr__('rotation_euler', (math.pi / 2, 0, 0)) for k, u in enumerate(np.arange(-.67, .68, .024))]
        def cordes(n, u0, u1, v0, v1, m, w, d): # du haut (u0..u1) vers le bas (v0..v1)
            V, F = [], []
            for k in range(n): t = k / (n - 1); a, c = u0 + (u1 - u0) * t, v0 + (v1 - v0) * t; i = len(V); V += [(c - w, -d, .21), (c + w, -d, .21), (a + w, -d, HP - .13), (a - w, -d, HP - .13)]; F.append((i, i + 1, i + 2, i + 3))
            libre(objet(maillage('cordes', V, F, m), 0, 0, 0))
        cordes(26, -.68, -.30, -.10, .62, cu, .0022, .152); cordes(70, -.26, .68, -.62, .60, ac, .0012, .142)
        n = 64; [libre(objet(forme('marteau', lambda: fond([maillage('m1', *_boite_v(-.003, .003, -.006, 0, 0, .13), mat('manche', 'C9A26B', .6)), maillage('m2', *_boite_v(-.0055, .0055, -.012, .040, .125, .148), fe)])), -.67 + 1.34 * k / (n - 1), -.225, HP - .36, 0, rx=-.12 if k % 9 else -.42)) for k in range(n)]; libre(boite(-.70, .70, -.27, -.235, HP - .42, HP - .35, b, .006)); libre(boite(-.70, .70, -.175, -.160, HP - .29, HP - .265, mat('feutre rouge', '8E1F26', .95), .004))
        libre(boite(-W2, W2, -P - .04, -.28, .60, .655, b, .006)); [libre(boite(s * (W2 - .05) - .05, s * (W2 - .05) + .05, -P - .06, -.30, .655, .78, b, .01)) for s in (-1, 1)]; bl, no = mat('touches ivoire', 'EFE9D8', .25), mat('touches ebene', '101012', .25)
        for k in range(52): u = -.61 + k * .02346; libre(boite(u + .0005, u + .0229, -P - .02, -.40, .665, .685 if k != 17 else .678, bl))
        for k in range(51):
            if k % 7 not in (1, 4): u = -.61 + (k + 1) * .02346; libre(boite(u - .0055, u + .0055, -P + .05, -.40, .685, .697, no))
        libre(boite(-W2, W2, -.30, -.26, .11, .60, b, .004)); [libre(cyl(u, -P + .02, .05, .07, .02, LAITON(), 10)) for u in (-.06, .06)]
    bloc(x - .78, x + .78, y - .62, y, 0, 1.3, 'bois', 'piano', rot) if rot % 180 == 0 else bloc(x - .30 - .35 * 0, x + .30, y - .78, y + .78, 0, 1.3, 'bois', 'piano')
def _boite_v(x0, x1, y0, y1, z0, z1): V = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]; return V, [(0, 1, 5, 4), (1, 3, 7, 5), (3, 2, 6, 7), (2, 0, 4, 6), (4, 5, 7, 6), (2, 3, 1, 0)]
def droit(cle, x, y, rot, h=1.28): o = met(cle, x, y, 0, rot, h=h, q=1.1, bloc=1, nom='piano'); return o
def atelier():
    nettoie(); en, pi, ch = ENDUIT(), PIERRE(), mat('chene fine', '6E4A2E', .5, tex='Wood049', t=1.2); tom = mat('tomettes fine', 'A2573A', .42, tex='Tiles066', t=1.3); sol(-W, W, Y0, D, 0, tom); BA = [(-2.6, -.75), (.75, 2.6)]
    mur(-W, Y0, W, Y0, ZS, en, [(a + W, b + W, .70, ZS) for a, b in BA] + [(W - .5, W + .5, 0, ZS)]); mur(W, Y0, W, D, ZS, pi); mur(W, D, -W, D, ZS, en, [(W - 2.95, W - 2.05, 0, 2.0)]); mur(-W, D, -W, Y0, ZS, pi); P = voute(-W, W, Y0, D, ZS, H, en); tympan(P, D, ZS, en, -1)
    # façade : la baie en arc va plus haut que la naissance de la voûte
    zb = 2.75; m2 = [(x, z) for x, z in P]; c = 0; V = [(x, Y0, z) for x, z in P]; F = []; 
    for k in range(len(P) - 1):
        (xa, za), (xb, zb_) = P[k], P[k + 1]; o = [(a, b) for a, b in BA + [(-.5, .5)] if a < (xa + xb) / 2 < b]; z0 = min(zb, za - .06, zb_ - .06) if o else ZS; nu([(xb, Y0, z0), (xa, Y0, z0), (xa, Y0, za), (xb, Y0, zb_)], en)
    dehors(-W - .8, W + .8, -.4, 3.2, -1.3, image_np('rue_floue3', rue_floue(21, chaud=1.05)), 1.5); vb = mat('devanture verte', '24392B', .4)
    for a, b in BA + [(-.5, .5)]:
        p0 = .70 if a != -.5 else 0; tableau_baie(a, b, p0, zb, .06, Y0, en, ch); [libre(boite(p, q, .05, .11, c0, d, vb, .004)) for p, q, c0, d in ((a, a + .06, p0, zb), (b - .06, b, p0, zb), (a, b, p0, p0 + .08), (a, b, zb - .06, zb), (a, b, 2.02, 2.08), ((a + b) / 2 - .02, (a + b) / 2 + .02, p0 if a != -.5 else 2.05, zb))]; nu([(b - .05, .08, p0), (a + .05, .08, p0), (a + .05, .08, zb), (b - .05, .08, zb)], VITRE())
        a != -.5 and libre(boite(a - .02, b + .02, .12, Y0 + .10, .66, .70, ch, .006))
    libre(boite(-.44, .44, .05, .10, .08, .62, vb, .004)); libre(boite(-.55, .55, .5, 1.15, .001, .013, mat('paillasson', '6A5334', .95, tex='Carpet014', t=.5), .003))
    # la Comtesse, sur son tapis
    tapis(1.45, 4.15, 2.7, 2.5, persan(6, 1024, 940, (54, 26, 30), (110, 58, 40), (212, 186, 140)), 0); met('Grand Piano/4', 1.55, 4.0, .012, 205, l=1.5, q=2.2, sans=1); bloc(.8, 2.35, 3.05, 5.0, 0, 1.0, 'bois', 'la Comtesse'); met('Step Stool/3', .95, 2.72, 0, 20, h=.48) if False else None; o = cyl(1.05, 2.55, .44, .50, .17, mat('velours tabouret', '6B1A24', .9, tex='Fabric036', t=.3), 24); o['nom'] = 'tabouret'; o['bloc'] = 1; libre(cyl(1.05, 2.55, .06, .44, .03, ch, 12)); [libre(boite(1.05 + .11 * math.cos(q) - .02, 1.05 + .11 * math.cos(q) + .02, 2.55 + .11 * math.sin(q) - .02, 2.55 + .11 * math.sin(q) + .02, 0, .07, ch)) for q in (0, 2.09, 4.19)]
    met('Candle Holder/1', 1.95, 4.55, 1.02, 0, h=.22, sans=1); met('Vase/3', 1.2, 4.75, 1.02, 0, h=.24, sans=1); objet(bouquet(2, .34), 1.2, 4.75, 1.18, 0, .8, c='C9707A'); met('Floor Lamp/7', 2.75, 3.1, 0, 200, h=1.45, sans=1); lampe(2.6, 3.0, 1.22, 34, 'FFC88C', r=.07)
    # les huit autres
    droit('Upright Piano/4', -2.95, 6.55, 90, 1.32) if False else droit('Upright Piano/4', -3.10, 6.3, 90, 1.32); droit('Upright Piano/2', 3.10, 6.75, -90, 1.18); droit('Upright Piano/7', -3.08, 1.75, 90, 1.30); droit('Upright Piano/1', 3.12, 8.45, -90, 1.22); droit('Upright Piano/5', -.95, 6.1, 180, 1.10); piano_ouvert(-W + .02, 4.1, 90); piano_ouvert(.30, 7.3, 180, '2A1A12')
    # un piano sous son drap
    V, F = [], []; n = 16; G = np.random.default_rng(2)
    for j in range(n + 1):
        for i in range(n + 1): u, v = i / n * 2 - 1, j / n * 2 - 1; r = max(abs(u), abs(v)); z = 1.05 - (0 if r < .72 else (r - .72) / .28 * 1.0) + .015 * math.sin(u * 9 + v * 5); k = 1 + .10 * max(0, r - .72) / .28 * math.sin(math.atan2(v, u) * 11); V.append((u * .92 * k, v * .52 * k, z))
    F = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]; libre(objet(maillage('drap', V, F, mat('drap', 'E4DED0', .95, tex='Fabric036', t=.4), lisse=True), 2.55, 1.35, 0, math.pi / 2)); bloc(2.0, 3.1, .5, 2.2, 0, 1.05, 'tissu', 'piano')
    # pendules arrêtées, chacune à son heure
    for k, (cle, x, y, z, r, h) in enumerate((('Wall Clock/1', -W + .06, 5.25, 1.85, 90, .34), ('Cuckoo Clock/1', -W + .10, 2.95, 1.55, 90, .46), ('Wall Clock/2', -W + .06, 6.9, 1.7, 90, .28), ('Cuckoo Clock/2', W - .10, 5.75, 1.6, -90, .42), ('Wall Clock/3', W - .06, 7.6, 1.75, -90, .32), ('Wall Clock/4', W - .06, 2.6, 1.7, -90, .30), ('Wall Clock/5', W - .06, 3.7, 1.8, -90, .26))): met(cle, x, y, z - h / 2, r, h=h, sans=1)
    met('Grandfather Clock/1', -1.75, D - .22, 0, 0, h=2.05, bloc=1); met('Grandfather Clock/6', W - .24, 5.6, 0, -90, h=1.95, bloc=1) if False else None; met('Mantel Clock/1', 3.10, 6.75, 1.19, -90, h=.28, sans=1); met('Mantel Clock/2', -3.10, 6.3, 1.33, 90, h=.24, sans=1); met('Metronome/1', -3.08, 1.55, 1.31, 90, h=.22, sans=1); met('Violin/1', 3.12, 8.4, 1.23, 60, l=.24, sans=1)
    # établi et outils
    met('Industrial Workbench/1', -.85, D - .42, 0, 0, l=1.9, bloc=1) if False else None; e = boite(.05, 2.15, D - .72, D - .06, .80, .86, ch, .006); e['bloc'] = 1; e['nom'] = 'etabli'; bloc(.05, 2.15, D - .72, D - .06, 0, .86); [libre(boite(a, a + .07, b, b + .07, 0, .80, ch, .004)) for a in (.08, 2.05) for b in (D - .70, D - .15)]; libre(boite(.1, 2.1, D - .68, D - .1, .20, .23, ch, .004)); met('Bench Vise/1', .35, D - .55, .86, 180, l=.28, sans=1); met('Articulated Desk Lamp/1', 1.9, D - .3, .86, 200, h=.5, sans=1); lampe(1.7, D - .5, 1.28, 16, 'FFD6A0', r=.05)
    libre(boite(.05, 2.15, D - .03, D - .005, 1.0, 1.75, mat('panneau outils', '7A5A3C', .8, tex='Cork001', t=.8), .004)); [met(k, x, D - .035, z, 0, h=h, sans=1, rx=0) if False else libre(met(k, x, D - .05, z, 90, h=h, q=.8)) for k, x, z, h in (('Claw Hammer/1', .25, 1.2, .30), ('Rubber Mallet/1', .50, 1.18, .30), ('Pliers/1', .74, 1.25, .18), ('Screwdriver/1', .92, 1.22, .22), ('Screwdriver/2', 1.04, 1.22, .20), ('Wood Chisel/1', 1.18, 1.22, .24), ('Hand Saw/1', 1.6, 1.15, .22), ('C-Clamp/1', 1.95, 1.2, .22))]
    for k, c in enumerate(('8E1F26', '1F5A3C', 'EDE6D4', '2A3A5A')): libre(objet(tour([(0, -.22), (.05, -.22), (.05, .22), (0, .22)], mat(None, c, .95), 14), .75 + k * .12, D - .28, .915, 0, ry=0, rx=math.pi / 2))
    [libre(objet(forme('diapason', lambda: fond([maillage('d1', *_boite_v(-.012, -.006, -.003, .003, .03, .13), INOX()), maillage('d2', *_boite_v(.006, .012, -.003, .003, .03, .13), INOX()), maillage('d3', *_boite_v(-.012, .012, -.003, .003, .022, .034), INOX()), maillage('d4', *_boite_v(-.003, .003, -.003, .003, -.03, .024), INOX())])), 1.25 + .06 * k, D - .62, .895, .5 * k, 1 + .15 * k)) for k in range(4)]; met('Mason Jar/1', 1.55, D - .25, .86, 0, h=.15, sans=1); met('Storage Basket/2', 1.05, D - .4, .23, 0, l=.42, sans=1)
    # bureau, téléphone
    met('Secretary Desk/1', 3.08, 7.55, 0, -90, h=1.1, bloc=1) if False else None; boite(2.55, 3.35, 8.95, 9.62, .72, .76, ch, .006)['bloc'] = 1; bloc(2.55, 3.35, 8.95, 9.62, 0, .76); [libre(boite(a, a + .05, b, b + .05, 0, .72, ch)) for a in (2.58, 3.27) for b in (8.98, 9.54)]; met('Desk Telephone/1', 2.75, 9.25, .76, -30, l=.22, sans=1); met("Banker's Desk Lamp/1", 3.15, 9.45, .76, 20, h=.34, sans=1); lampe(3.1, 9.3, 1.02, 7, 'FFD9A0', r=.04); [objet(petit(.21, .30, .004, OBJ(.7), .0005), 3.0 + .01 * k, 9.12, .762 + .004 * k, .1 * k, c='F2ECDC') for k in range(5)]
    # lit derrière le paravent
    met('Folding Room Divider/2', -1.35, 8.0, 0, 78, h=1.75, q=.9, sans=1); bloc(-1.5, -1.2, 7.25, 8.75, 0, 1.7, 'tissu', 'paravent'); libre(boite(-3.3, -1.75, 7.75, D - .1, .0, .30, ch, .01)) if False else None; b = boite(-3.40, -2.45, 7.35, 9.35, 0, .34, ch, .01); b['bloc'] = 1; b['nom'] = 'lit'; libre(boite(-3.38, -2.47, 7.37, 9.33, .34, .52, mat('matelas fine', 'EDE8DC', .9, tex='Fabric036', t=.4), .05)); libre(boite(-3.41, -2.43, 7.33, 8.75, .47, .57, mat('couverture', '4A2E44', .95, tex='Fabric036', t=.35), .04)); coussin(-2.92, 9.12, .52, .60, .38, 'E9E3D6', 0, -1.0); met('Side Table/1', -2.1, 9.35, 0, 0, h=.5, bloc=1); met('Table Lamp/2', -2.1, 9.35, .5, 0, h=.4, sans=1); lampe(-2.1, 9.33, .82, 12, 'FFC58A', r=.06)
    for x, y in ((-1.5, 3.1), (.2, 5.6), (-1.3, 7.0)): met('Pendant Light/2', x, y, 2.45, 0, l=.26, sans=1, q=.7); lampe(x, y, 2.4, 24, 'FFCB92', r=.09)
    met('Space Heater/1', -.2, D - .3, 0, 0, h=.6, bloc=1); etagere_murale(-2.4, D, 1.55, 1.3, .22, ch, livres()); etagere_murale(-2.4, D, 1.9, 1.3, .22, ch, livres()) if False else None; porte(-2.5 + .0, D - .02, 0, .82, 1.95, '5E4A38') if False else None; porte(2.5, D - .02, 0, .86, 1.96, '5E4A38'); met('Music Stand/1', .35, 3.4, 0, 30, h=1.15, sans=1); [affiche(W - .01, y, z, l, h, im_toile(60 + k, 300, 300, ('taches', 'lignes', 'champ')[k]), 'd') for k, (y, z, l, h) in enumerate(((1.35, 1.6, .5, .6), (4.6, 1.62, .4, .3), (4.6, 1.25, .4, .3)))]
PLAN = dict(H=H, sols=[[-W, W, Y0, D, 0, 0, '', 'tomette']], plafonds=[[-W, W, Y0, D, 3.1, 'voute']], murs=[[W, Y0, -W, Y0, 0, H, 'verre'], [W, D, W, Y0, 0, H, 'pierre'], [-W, D, W, D, 0, H, 'enduit'], [-W, Y0, -W, D, 0, H, 'pierre']], lampes=[[-1.5, 3.1, 2.4, 3, 6], [.2, 5.6, 2.4, 3, 6], [2.6, 3.0, 1.3, 3, 5]],
    points=dict(porte=[0, .9, 0, 0], dedans=[-.2, 1.7, 0, 0], piano_1=[-2.15, 4.1, 0, -90], piano_2=[1.05, 2.05, 0, 0], piano_3=[.30, 8.35, 0, 180], etabli=[1.1, 8.55, 0, 0], outils=[1.75, 8.55, 0, 0], tabouret=[.65, 2.35, 0, 35], bureau=[2.2, 9.05, 0, 90], lit=[-2.0, 8.35, 0, -90], fenetre=[-1.5, 1.05, 0, 180], telephone=[2.25, 8.8, 0, 60], sortie_secours=[2.4, 9.2, 0, 0]),
    ambiance=dict(couleur=[1, .9, .76], lumiere=.3, jour=.1), cadrages={'0': dict(de=[-.4, .95, 1.6], vers=[.9, 6.0, 1.05], fov=70, ambiance='apresmidi'), '1': dict(de=[-1.0, 7.0, 1.7], vers=[1.4, 2.0, 1.0], fov=68, ambiance='apresmidi'), '2': dict(de=[-1.7, 5.0, 1.45], vers=[-3.4, 3.9, .95], fov=58, ambiance='apresmidi')})
if __name__ == '__main__':
    br = '--brouillon' in sys.argv; atelier(); lampe(0, -.9, 1.8, 260, 'E8EDFF', l=(6.4, 2.6), vise=(0, 5, 1.0)); S = Soupe(.4 if br else .7); c = Cuisson('atelier_fine', S, dens=14 if br else 28, cote=1024, rayons=40 if br else 80); c.eclaire()
    for k in ['0', '1', '2']: v = PLAN['cadrages'][k]; c.apercu(f'/tmp/fine_{k}.jpg', v['de'], v['vers'], v['fov'], 960, 540)
    if not br: from paquet_lieu import ecrit; ecrit(c, {**PLAN, 'plus': BLOCS}, (-.3, 5.0, 1.6), (-W, Y0, 0, W, D, 3.2))
