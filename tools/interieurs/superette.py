"""Épi'Nuit, 18 rue Romarin : la supérette ouverte toute la nuit au bas des Pentes. Deux allées étroites, frigos bourdonnants, néon qui grésille."""
from produits import *
from bouchon import dehors, rue_floue
W, D, H, Y0, DR = 3.62, 10.2, 3.0, .30, 13.0
def armoire_froide(x, y, rot, l=.72, h=2.05, k=0):
    """armoire à boissons : porte vitrée, éclairage, bandeau"""
    c = mat('froid noir', '1B1C1F', .35, .2); bl = mat('interieur froid', 'EEF2F2', .4); p = .62
    with ici(x, y, rot):
        [libre(boite(a, b, -p, 0, 0, h, c, .004)) for a, b in ((-l / 2, -l / 2 + .03), (l / 2 - .03, l / 2))]; libre(boite(-l / 2 + .03, l / 2 - .03, -.03, 0, .1, h - .2, bl)); libre(boite(-l / 2, l / 2, -p, 0, 0, .14, c, .004)); libre(boite(-l / 2, l / 2, -p - .02, 0, h - .22, h, mat('bandeau froid', ('1F5FA8', 'C8232C', '2E7D4F')[k % 3], .35, emet=.9), .004)); [libre(boite(a, b, -p - .02, -p + .01, .14, h - .22, c, .003)) for a, b in ((-l / 2 + .0, -l / 2 + .045), (l / 2 - .045, l / 2))]; libre(boite(l / 2 - .06, l / 2 - .045, -p - .05, -p - .02, .8, 1.35, INOX(), .004)); nu([Vector(ici.pile[-1] @ Vector(v)) for v in ((-l / 2 + .045, -p, .14), (l / 2 - .045, -p, .14), (l / 2 - .045, -p, h - .22), (-l / 2 + .045, -p, h - .22))], VITRE())
        [libre(boite(s * (l / 2 - .05) - .008, s * (l / 2 - .05) + .008, -p + .03, -p + .05, .18, h - .26, mat('led froide', 'F2F8FF', emet=9))) for s in (-1, 1)]; lampe(0, -p + .05, 1.05, 9, 'EAF4FF', l=(l * .8, 1.5), vise=ici.pile[-1] @ Vector((0, 0, 1.0)))
        for j in range(5): z = .18 + j * .33; libre(boite(-l / 2 + .03, l / 2 - .03, -p + .07, -.03, z - .008, z, INOX())); rayon('flacon' if (j + k) % 3 else 'conserve', 2, .99)(-l / 2 + .04, l / 2 - .04, p - .10, z + .001, .30)
def cagette(x, y, z, cle, n=22, r=.075, c='C9A26B'):
    m = mat('cagette', c, .8, tex='Wood058', t=.8)
    with ici(x, y, 0, z):
        libre(boite(-.25, .25, -.16, .16, 0, .012, m)); [libre(boite(-.25, .25, s * .16 - .005, s * .16 + .005, a, b, m)) for s in (-1, 1) for a, b in ((.02, .06), (.075, .12))]; [libre(boite(s * .25 - .005, s * .25 + .005, -.16, .16, a, b, m)) for s in (-1, 1) for a, b in ((.02, .06), (.075, .12))]
        for k in range(n): i, j = k % 6, k // 6; met(cle, -.20 + i * .08 + RND.uniform(-.008, .008), -.11 + j * .075 + RND.uniform(-.008, .008), .05 + (.03 if (i + j) % 2 else .0), RND.uniform(0, 360), l=r, sans=1, q=.5)
def superette():
    nettoie(); bl = mat('mur supérette', 'F1EFE7', .8, tex='Plaster001', t=2.6); so = mat('sol supérette', 'D7D6D0', .35, tex='Tiles002', t=1.25); pl = mat('plinthe grise', '6A6E70', .5); vt = mat('bande verte', '1F6A4A', .5)
    sol(-W, W, Y0, D, 0, so); BA = [(-3.2, -.75), (.75, 3.2)]; T = [(a + W, b + W, .42, 2.45) for a, b in BA] + [(-.5 + W, .5 + W, 0, 2.45)]; mur(-W, Y0, W, Y0, H, bl, T, plinthe=pl); mur(W, Y0, W, D, H, bl, plinthe=pl); mur(W, D, -W, D, H, bl, [(W - 3.3, W - 2.4, 0, 2.05)], plinthe=pl); mur(-W, D, -W, Y0, H, bl, plinthe=pl)
    [libre(boite(*b, 2.42, 2.62, vt, .002)) for b in ((-W, -W + .012, Y0, D), (W - .012, W, Y0, D), (-W, W, D - .012, D))]
    # faux plafond de dalles et pavés lumineux ; un tube qui grésille
    plafond(-W, W, Y0, D, H, mat('dalles plafond', 'EDEDE8', .9, tex='Tiles002', t=2.4)); LED = mat('pave led', 'F6FAFF', emet=3.2)
    for x in (-1.75, 1.75):
        for y in (1.6, 4.0, 6.4, 8.8): libre(boite(x - .3, x + .3, y - .3, y + .3, H - .012, H - .002, LED)); lampe(x, y, H - .03, 42 if (x, y) != (-1.75, 6.4) else 10, 'F2F8FF', l=(.56, .56))
    # vitrine vue du dedans : affiches à l'envers, enseigne au néon, rue
    dehors(-W - .4, W + .4, -.3, 2.9, -1.2, image_np('rue_floue2', rue_floue(9)), 1.5); al = mat('alu', '4A4E52', .35, .7)
    for a, b in BA:
        tableau_baie(a, b, .42, 2.45, .06, Y0, bl); [libre(boite(p, q, .05, .11, c, d, al, .003)) for p, q, c, d in ((a, a + .045, .42, 2.45), (b - .045, b, .42, 2.45), (a, b, .42, .465), (a, b, 2.405, 2.45), ((a + b) / 2 - .02, (a + b) / 2 + .02, .42, 2.45))]; nu([(b, .08, .42), (a, .08, .42), (a, .08, 2.45), (b, .08, 2.45)], VITRE())
    G = random.Random(2); [libre(objet(maillage('af', [(l / 2, 0, 0), (-l / 2, 0, 0), (-l / 2, 0, h), (l / 2, 0, h)], [(0, 1, 2, 3)], mat(None, c, .8)), x, .10, z)) for x, z, l, h, c in ((-2.75, 1.45, .42, .58, 'E9DFA0'), (-2.2, 1.6, .30, .42, 'F0C8C0'), (-1.5, 1.35, .5, .36, 'CFE0D0'), (1.3, 1.5, .42, .58, 'F2E8D4'), (2.55, 1.35, .42, .60, 'BFD4E4'))]
    tableau_baie(-.5, .5, 0, 2.45, .06, Y0, bl); [libre(boite(p, q, .05, .11, c, d, al, .003)) for p, q, c, d in ((-.5, -.44, 0, 2.45), (.44, .5, 0, 2.45), (-.44, .44, 2.05, 2.12), (-.44, .44, 2.39, 2.45), (-.44, .44, 0, .1))]; nu([(.44, .08, .1), (-.44, .08, .1), (-.44, .08, 2.4), (.44, .08, 2.4)], VITRE()); libre(boite(.34, .37, .11, .16, .8, 1.35, INOX(), .006)); libre(boite(-.6, .6, .42, 1.22, .001, .012, mat('paillasson gris', '4A4C4E', .95, tex='Carpet014', t=.4), .003))
    # comptoir
    bois = mat('comptoir stratifie', '8A5B38', .45, tex='Wood058', t=1.1); o = boite(-3.35, -1.35, 2.15, 2.72, 0, .94, bois, .004); o['bloc'] = 1; o['nom'] = 'comptoir'; libre(boite(-3.4, -1.3, 2.10, 2.77, .94, .98, mat('dessus comptoir', '2A2C2E', .3), .006)); libre(boite(-3.35, -1.35, 2.72, 2.735, .30, .88, mat('facade jaune', 'E3B32A', .5), .002)); boite(-1.4, -1.35, .9, 2.15, 0, .94, bois, .004)['bloc'] = 1
    met('Cash Register/8', -2.0, 2.4, .98, 0, l=.36, sans=1); met('Payment Card Reader/1', -1.6, 2.62, .98, 200, l=.09, sans=1); met('Barcode Scanner/1', -2.4, 2.35, .98, 160, h=.16, sans=1)
    with ici(-2.8, 2.77, 180, .98): # présentoirs de confiseries, côté client
        for j in range(3): libre(boite(-.42, .42, -.10 - .02 * (2 - j), .02, .02 + j * .10, .03 + j * .10, INOX())); [libre(objet(boite_p(RND.randrange(64), .085, .03, .07), -.36 + i * .09, -.09 - .02 * (2 - j), .032 + j * .10, 0)) for i in range(9)]
    with ici(-3.0, .62, 180): [libre(boite(-.5, .5, -.24, 0, z - .015, z, bois)) for z in (.5, .9, 1.3, 1.7)]; [rayon('flacon', 2)(-.48, .48, .22, z + .002, .34) for z in (.5, .9, 1.3)]
    bloc(-3.55, -2.45, .36, .65, 0, 1.7); met('Step Stool/1', -2.5, 1.45, 0, 20, h=.45, sans=1)
    with ici(-W + .01, 1.55, 90): [libre(boite(-.75, .75, -.20, 0, z - .015, z, bois, .002)) for z in (1.05, 1.42, 1.79, 2.16)]; [rayon('flacon' if z != 1.42 else 'boite', 2)(-.73, .73, .19, z + .002, .33) for z in (1.05, 1.42, 1.79)]
    met('Television/1', -W + .28, 2.65, 2.15, 60, l=.52, sans=1); met('Desk Fan/1', -3.1, 2.4, .98, 30, h=.34, sans=1); met('Vintage Radio/9', -3.15, 2.62, .98, 150, l=.2, sans=1)
    # gondoles : deux allées
    for y in (4.7, 6.1, 7.5): gondole(-.62, y, 90, 1.34, 5, 1.6); gondole(-.60, y, -90, 1.34, 5, 1.6)
    for x, r in ((-.61, 0),): gondole(x, 3.99, 0, .78, 5, 1.6, .34); gondole(x, 8.21, 180, .78, 5, 1.6, .34)
    bloc(-1.04, -.18, 3.62, 8.58, 0, 1.6, 'metal', 'gondole')
    for y in (2.4, 3.9, 5.4, 6.9, 8.4): gondole(W - .01, y, -90, 1.46, 6, 2.1, .40)
    bloc(W - .46, W, 1.65, 9.15, 0, 2.1, 'metal', 'rayon mural')
    [armoire_froide(-W + .01, 4.05 + .76 * k, 90, k=k) for k in range(6)]; bloc(-W, -W + .68, 3.65, 8.25, 0, 2.05, 'verre', 'frigo')
    # fruits devant la vitrine, paniers, glaces, cartons
    [libre(boite(1.0, 2.95, .42 + .42 * j, .84 + .42 * j, 0, .62 - .16 * j, mat('estrade verte', '2F5E46', .7, tex='Wood058', t=1), .006)) for j in range(2)]; bloc(1.0, 2.95, .42, 1.26, 0, .6)
    for i, cle in enumerate(('Apple/1', 'Lemon/1', 'Tomato/1')): cagette(1.32 + i * .62, .62, .62, cle, 20)
    for i, cle in enumerate(('Potato/1', 'Apple/2', 'Banana/1')): cagette(1.32 + i * .62, 1.04, .46, cle, 18, .08 if i < 2 else .15)
    for k in range(5): met('Shopping Basket/1', .98, 1.62, .06 * k, 90, l=.42, sans=1, q=.7)
    met('Chest Freezer/1', 1.35, 9.72, 0, 0, l=1.3, bloc=1); [met('Corrugated Parcel Box/1', x, y, z, r, l=.42, sans=z > 0) for x, y, z, r in ((-2.2, 9.75, 0, 8), (-2.2, 9.75, .30, -12), (-1.72, 9.8, 0, 3))]; met('Mop Bucket/1', -3.2, 9.6, 0, 40, h=.6, bloc=1)
    libre(objet(tour([(0, .16), (.12, .145), (.22, .10), (.29, .03), (.30, 0)], mat('miroir bombe', 'D4DADC', .05, 1), 20), W - .32, D - .32, 2.55, 2.4, rx=math.radians(118))); libre(objet(tour([(0, -.09), (.05, -.075), (.075, -.03), (.08, 0), (.09, 0), (.09, .02), (0, .02)], mat('dome camera', '16171A', .1), 14), 2.4, 9.4, H - .02)); [libre(boite(x - .02, x + .02, y - .5, y + .5, H - .32, H - .29, INOX())) for x, y in ()]
    met('Fire Extinguisher/1', W - .2, 9.6, .3, -90, h=.5, sans=1); porte(-2.85, D - .02, 0, .84, 2.0, 'C9CDC9'); PX = mat('panneau rayon', '1F6A4A', .5)
    for x, y, L in ((-1.95, 5.9, ['#Frais']), (1.35, 5.9, ['#Épicerie', 'du monde']), (-2.3, 3.0, ['#Caisse'])): im = image_np('p' + L[0][1:4] + str(len(L)), mots(L, 420, 180, (31, 106, 74), (255, 246, 214), police=None, taille=52)); [tableau(x, y + s * .02, 2.62, .8, .34, im, None, 'fond', ep=.006) if s < 0 else None for s in (-1, 1)]; nu([(x + .4, y + .012, 2.45), (x - .4, y + .012, 2.45), (x - .4, y + .012, 2.79), (x + .4, y + .012, 2.79)], PX); [libre(cyl(x + s * .3, y, 2.79, H, .003, NOIR(), 5)) for s in (-1, 1)]
    # réserve
    mur(-W, D + .02, 1.2, D + .02, 2.7, bl, [(.32, 1.22, 0, 2.05)]); mur(1.2, D, 1.2, DR, 2.7, bl); mur(1.2, DR, -W, DR, 2.7, bl, [(3.6, 4.5, 0, 2.05)]); mur(-W, DR, -W, D, 2.7, bl); sol(-W, 1.2, D, DR, 0, mat('beton reserve', 'A9A7A0', .7, tex='Concrete034', t=2.2)); plafond(-W, 1.2, D, DR, 2.7, bl); met('Warehouse Shelving Unit/1', .75, 11.7, 0, -90, l=1.8, bloc=1); [met('Corrugated Parcel Box/1', .75, 11.1 + .45 * j, .62 * i + .12, 90, l=.4, sans=1) for i in range(3) for j in range(3)]; [met('Plastic Crate/1', -1.0 + .0 * i, DR - .35, .30 * i, 0, l=.52, sans=i > 0) for i in range(4)]; met('Hand Truck/1', -3.2, 12.4, 0, 60, h=1.1, bloc=1); lampe(-1.2, 11.6, 2.62, 34, 'F6F2E4', l=(1.2, .1)); libre(boite(-1.8, -.6, 11.55, 11.65, 2.63, 2.67, mat('tube', 'FFF6E8', emet=5))); porte(-2.85, DR - .02, 0, .84, 2.0, '8A938F')
PLAN = dict(H=H, sols=[[-W, W, Y0, D, 0, 0, '', 'carrelage'], [-W, 1.2, D, DR, 0, 0, '', 'beton']], plafonds=[[-W, W, Y0, D, H, 'dalles'], [-W, 1.2, D, DR, 2.7, 'blanc']], murs=[[W, Y0, -W, Y0, 0, H, 'verre'], [W, D, W, Y0, 0, H, 'platre'], [-W, D, -3.3, D, 0, H, 'platre'], [-2.4, D, W, D, 0, H, 'platre'], [-W, Y0, -W, DR, 0, H, 'platre'], [1.2, DR, 1.2, D, 0, 2.7, 'platre'], [-W, DR, 1.2, DR, 0, 2.7, 'platre']], lampes=[[x, y, H - .1, 4, 7] for x in (-1.75, 1.75) for y in (1.6, 4.0, 8.8)],
    points=dict(porte=[0, .8, 0, 0], dedans=[0, 1.6, 0, 0], comptoir=[-2.2, 3.25, 0, 180], caisse=[-1.8, 3.2, 0, 180], employe=[-2.1, 1.75, 0, 0], rayon_1=[-1.6, 6.0, 0, 90], rayon_2=[.4, 5.2, 0, -90], rayon_3=[2.6, 5.4, 0, 90], frigo=[-2.35, 6.3, 0, -90], client_1=[2.6, 3.4, 0, 90], client_2=[.4, 7.6, 0, -90], camera=[2.2, 9.0, 0, 0], reserve=[-1.2, 11.6, 0, 0], sortie_secours=[-2.55, 12.45, 0, 0], couvert_1=[-.6, 9.0, 0, 180], couvert_2=[-1.7, 3.15, 0, 180], couvert_3=[-.6, 3.25, 0, 0]),
    ambiance=dict(couleur=[.96, .98, 1], lumiere=.4, jour=.1), cadrages={'0': dict(de=[.1, .7, 1.6], vers=[.5, 8, 1.15], fov=74, ambiance='nuit'), '1': dict(de=[1.9, 9.0, 1.65], vers=[1.0, 1.5, 1.1], fov=70, ambiance='apresmidi'), '2': dict(de=[-.4, 3.4, 1.6], vers=[-2.9, 1.7, 1.25], fov=66, ambiance='nuit')})
if __name__ == '__main__':
    br = '--brouillon' in sys.argv; superette(); lampe(0, -.9, 1.7, 200, 'E4ECFF', l=(6.6, 2.2), vise=(0, 5, 1.0)); S = Soupe(.4 if br else .62); c = Cuisson('superette_pentes', S, dens=14 if br else 26, cote=1024, rayons=40 if br else 72); c.eclaire(cibles={'lampes': .36, 'jour': .10})
    for k in ['0', '1', '2']: v = PLAN['cadrages'][k]; c.apercu(f'/tmp/superette_{k}.jpg', v['de'], v['vers'], v['fov'], 960, 540)
    if not br: from paquet_lieu import ecrit; ecrit(c, {**PLAN, 'plus': BLOCS}, (1.4, 5.0, 1.6), (-W, Y0, 0, W, D, H))
