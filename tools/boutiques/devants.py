"""Vitrines : ce qui est exposé juste derrière la glace (entre 5 et 70 cm), rendu avec la pièce. La porte du magasin est toujours vers x = 1,85 : on laisse ce passage libre."""
from garnir import *
import interieurs as I
from PIL import Image, ImageDraw, ImageFont
F = '/home/claude/raw/eq_boutiques/polices/'; ft = lambda n, t: ImageFont.truetype(F + n + '.ttf', t)
D = {}
def d(f): D[f.__name__] = f; return f
def estrade(h=.42, m=None, x0=-2.47, x1=1.22, y0=.05, y1=.66): boite(x0, x1, y0, y1, 0, h, m or mat(None, 'E9E2D4', .5), .004); return h
def plots(L, m=None):
    for x, y, l, h, z in L: boite(x - l / 2, x + l / 2, y - .13, y + .13, z, z + h, m or mat(None, 'F2EEE6', .4), .004)
def spots(n=5, W=26, c='FFE2BC', x0=-2.2, x1=1.1):
    for k in range(n): x = x0 + (x1 - x0) * k / (n - 1); cyl(x, .22, 3.02, 3.14, .035, I.NOIR(), 12); cyl(x, .22, 3.012, 3.02, .028, mat(None, 'FFE9CC', emet=40), 12); spot(x, .22, 3.0, (x, .42, .5), W, c, 55)
def couverture(k):
    im = Image.fromarray(toile(200 + k, 220, 300)); q = ImageDraw.Draw(im); t = ['Les Quais', 'Nuit d’août', 'La Traverse', 'Gone', 'Brouillard', 'Le Canut', 'Deux Rives', 'Soierie', 'Atlas', 'Hiver', 'La Pente', 'Vol de jour', 'Récits', 'Cuisine', 'Vogue', 'Lumières'][k % 16]; c = (250, 246, 236) if k % 3 else (24, 24, 28); b = (24, 24, 28) if k % 3 else (244, 238, 224); y = 200 if k % 2 else 30
    q.rectangle((0, y, 220, y + 62), fill=b); q.text((110, y + 30), t, font=ft(['titre', 'etroit', 'gras'][k % 3], 34), fill=c, anchor='mm'); return image_np(f'couv{k}', np.array(im))
def livre_face(x, y, z, k, h=.23, inc=-.22, rot=0):
    l = h * .72; g = forme(('lf', k, h), lambda: fond([petit(round(l, 3), .022, h, OBJ(.5), .002), maillage('c', [(-l / 2, -.0118, 0), (l / 2, -.0118, 0), (l / 2, -.0118, h), (-l / 2, -.0118, h)], [(0, 1, 2, 3)], mat(None, r=.35, img=couverture(k)), [(0, 0), (1, 0), (1, 1), (0, 1)])])); objet(g, x, y, z, rot, 1, c=pris('livres'), rx=inc)
def fiche(k):
    g = random.Random(k); im = Image.new('RGB', (420, 300), (250, 250, 248)); q = ImageDraw.Draw(im); ciel = Image.fromarray(toile(300 + k, 420, 190, 'paysage')); im.paste(ciel, (0, 0)); mur = g.choice([(214, 190, 150), (224, 210, 186), (196, 160, 130), (206, 202, 192)]); x0 = g.randint(20, 90); w = g.randint(200, 300); q.rectangle((x0, 24, x0 + w, 190), fill=mur); q.polygon([(x0 - 8, 26), (x0 + w + 8, 26), (x0 + w - 14, 4), (x0 + 14, 4)], fill=(150, 84, 60)); n = g.randint(4, 6)
    for i in range(n):
        for j in range(3): a = x0 + (i + .5) * w / n; b = 40 + j * 50; q.rectangle((a - 9, b, a + 9, b + 32), fill=(70, 80, 90)); q.rectangle((a - 17, b, a - 10, b + 32), fill=(150, 160, 150)); q.rectangle((a + 10, b, a + 17, b + 32), fill=(150, 160, 150))
    q.rectangle((0, 190, 420, 300), fill=(250, 250, 248)); q.rectangle((0, 190, 420, 194), fill=(40, 90, 120)); q.text((16, 206), g.choice(['T2', 'T3', 'T4', 'T5', 'Canut', 'Studio']) + f' · {g.randint(24, 140)} m²', font=ft('baton', 28), fill=(30, 34, 40)); q.text((16, 246), g.choice(['Croix-Rousse', 'Presqu’île', 'Vieux Lyon', 'Ainay', 'Terreaux', 'Saint-Paul']), font=ft('baton', 20), fill=(110, 116, 122)); q.text((404, 250), f'{g.randint(140, 890)} 000 €', font=ft('baton', 26), fill=(180, 60, 40), anchor='ra'); return image_np(f'fiche{k}', np.array(im))
def affiche(L, x, y, z, l, h, fd='2F4F4A', en='F4EEE0', pol='titre', t=52):
    w = 420; hh = int(w * h / l); im = Image.new('RGB', (w, hh), hxr(fd)); q = ImageDraw.Draw(im); q.rectangle((14, 14, w - 14, hh - 14), outline=hxr(en), width=3); yy = (hh - sum(t * (1.7 if s.startswith('#') else 1.15) for s in L)) / 2
    for s in L: T = int(t * (1.4 if s.startswith('#') else 1)); q.text((w / 2, yy), s.lstrip('#'), font=ft(pol, T), fill=hxr(en), anchor='ma'); yy += T * 1.2
    I.ECRITS.append((x, y - .03, z, l, h)); tableau(x, y, z, l, h, image_np(f'aff{abs(hash(tuple(L))) % 10 ** 6}_{fd}', np.array(im)), None)
hxr = lambda h: tuple(int(h[k:k + 2], 16) for k in (0, 2, 4))
def rang(f, x0, x1, y, z, h=.4, prof=.16): 
    with ici(0, y + prof / 2): f(x0, x1, prof, z, h)

@d
def boulangerie():
    h = estrade(.62, mat('bleuvert', '2F4F4A', .4)); mb = I.MARBRE(); boite(-2.47, 1.22, .04, .67, .62, .645, mb); g = mat('gradin', 'CDB48F', .6, tex='Wood066', t=1.); boite(-2.45, 1.2, .40, .66, .645, .80, g)
    rang(series(I.CRO, .125, l=.13, rot=(60, 120)), -2.4, -1.0, .14, .65); rang(series(I.CRO, .125, l=.13, rot=(60, 120)), -2.4, -1.0, .27, .65); rang(series(I.GAT, .15, h=.085), -.9, .3, .15, .65); rang(series(I.GAT, .15, h=.085), -.9, .3, .30, .65); rang(series(I.MICHE, .28, l=.25), -2.4, .2, .53, .80)
    for k in range(3): pose('Storage Basket/2', .75, .5, .80, l=.55) if k == 0 else None
    for k in range(11): objet(modele(I.BAG[k % 4]), .55 + (k % 6) * .075, .5 + (k // 6) * .05, 1.12 + (k // 6) * .02, 0, .56 / max(dim(I.BAG[k % 4])[:2]), ry=math.pi / 2 + R.uniform(-.1, .1), rx=.18)
    pose('Cake Stand/3', .62, .2, .645, l=.3); [pose('s:food_prepared_cupcake_%s01' % 'ac'[k % 2], .62 + .09 * math.cos(k * 1.25), .2 + .09 * math.sin(k * 1.25), .69, l=.065) for k in range(5)]; spots(5)
@d
def boucherie():
    estrade(.55, mat('rouge', '8A1E1E', .3)); boite(-2.47, 1.22, .04, .67, .55, .575, I.MARBRE()); v = ['s:food_prepared_steak_c01', 's:food_prepared_steak_h01']
    for k in range(6):
        x = -2.15 + k * .57; boite(x - .26, x + .26, .10, .58, .575, .60, I.INOX(), .008); [pose(R.choice(v), x - .17 + i * .115, .18 + j * .13, .60 + j * .02, R.uniform(60, 120), l=.15) for i in range(4) for j in range(3)] if k % 2 == 0 else [objet(forme('sauc2', lambda: tour([(0, 0), (.022, .01), (.026, .05), (.026, .2), (.018, .25), (0, .26)], mat('sauc', '8E3B2C', .35), 10)), x - .2 + i * .06, .2 + (i % 2) * .2, .626, 0, rx=-math.pi / 2) for i in range(8)]
        objet(petit(.09, .004, .06, mat('etiq', 'F6F2E6', .7), .001), x, .09, .60, rx=-.2)
    tube([(-2.4, .4, 2.75), (1.2, .4, 2.75)], .014, I.INOX()); [objet(forme('jambon', lambda: tour([(0, -.62), (.05, -.6), (.10, -.48), (.115, -.34), (.07, -.15), (.03, -.05), (.012, 0)], mat('jb', 'B5764A', .5, tex='Leather009', t=.3), 16)), -2.2 + k * .42, .4, 2.73, R.uniform(0, 6), (1, .75, 1)) for k in range(8)]; spots(5, 20, 'FFE6DC')
@d
def fromager():
    estrade(.5, I.CHF()); boite(-2.45, 1.2, .38, .66, .5, .72, I.CH()); c = ['E9D7A6', 'D9A441', 'F1ECDD', 'B98A4E', 'E7E3D8', 'C97F3A']
    for k in range(9): r = R.choice((.14, .17, .11)); hh = r * R.uniform(.5, .8); cyl(-2.2 + k * .4, .52, .72, .72 + hh, r, mat(None, c[k % 6], .85, tex='Rock054', t=.3, rel=.4), 32); cyl(-2.2 + k * .4, .52, .72 + hh, .72 + hh * 1.8, r * .8, mat(None, c[(k + 2) % 6], .85, tex='Rock054', t=.3, rel=.4), 32) if k % 2 else None
    for k in range(26): r = R.choice((.035, .045, .05)); cyl(-2.35 + k * .135, .2 + .08 * (k % 2), .5, .535, r, mat(None, c[(k * 5) % 6], .8), 20)
    [objet(bouteille(k % 3), .85 + (k % 3) * .11, .2 + (k // 3) * .1, .5, c='F0E8D4') for k in range(6)]; pose('Storage Basket/3', .0, .2, .5, l=.3); spots(5, 24, 'FFDDA8')
@d
def fleuriste():
    fl = 'E9577A F4C7D2 F7F3EA E8A72F C8372D 8E5BB5 F2E27A'.split(); [(boite(x - .16, x + .16, .1, .42, 0, h, I.CH()), pose(['Vase/5', 'Vase/8', 'Vase/3', 'Vase/1'][k % 4], x, .26, h, h=.3), objet(bouquet(k, .42), x, .26, h + .22, 0, 1.25, c=fl[k])) for k, (x, h) in enumerate(((-2.2, .5), (-1.7, .8), (-1.15, .4), (-.5, .9), (.1, .55), (.7, .75)))]; [objet(plante(k, .9, (.35, .1)), x, .5, 0, c='B8562F') for k, x in enumerate((-1.45, -.2, .95))]; spots(4)
@d
def librairie():
    estrade(.5, I.CHF())
    for r, (y, z) in enumerate(((.16, .5), (.34, .68), (.52, .86))):
        if r: boite(-2.45, 1.2, y - .09, .66, .5, z, I.CHF())
        x = -2.3
        while x < 1.1: h = R.choice((.21, .24, .27, .30)); livre_face(x, y, z, R.randint(0, 31), h); x += h * .72 + R.uniform(.03, .1)
    spots(5)
def _mannequins(L, h=.14, m=None):
    estrade(h, m); [I._mannequin(x, .36, rot, c, c2, robe, z=h) for x, rot, c, c2, robe in L]
@d
def mode_femme(): _mannequins([(-2.05, 12, 'C9707A', '', True), (-1.35, -8, 'E9DFD2', '6B6F5A', False), (.1, 10, '7E8E9E', '', True), (.8, -14, 'D8B07A', '', True)]); boite(-.85, -.35, .2, .55, .14, .6, mat(None, 'E9C9C2', .4)); objet(sac(), -.6, .37, .6, .2, c='8A3A3A'); spots(6, 34)
@d
def mode_homme(): _mannequins([(-2.0, 10, '23303A', '4A4B4D', False), (-1.25, -10, 'C9BDA6', '2A2E38', False), (.55, 8, '5A3A2E', '1C1D22', False)], .1, mat(None, '2A2A2C', .5)); boite(-.75, -.05, .2, .55, .1, .5, I.CHF()); rang(chaussures(), -.72, -.05, .36, .5, .3); spots(6, 34)
@d
def mode_vive(): _mannequins([(-2.0, 10, 'E0A526', '2B6CA3', False), (-1.3, -6, 'C8372D', '', True), (-.55, 8, 'E9E4D8', '3E8E5A', False), (.7, -12, '7A3E86', '', True)], .12, mat(None, 'F6F6F4', .3)); affiche(['#-30 %', 'fin de série'], .08, .5, 1.2, .5, .8, 'C8372D', 'FFFFFF', 'etroit', 66); spots(6, 34)
@d
def chaussures_():
    estrade(.35); g = [(-2.1, .45, .38, .15), (-1.6, .45, .38, .4), (-1.1, .45, .38, .6), (-.6, .45, .38, .35), (-.1, .45, .38, .55), (.4, .45, .38, .2), (.9, .45, .38, .45)]; plots([(x, y, l, h, .35) for x, y, l, h in g]); f = chaussures()
    for x, y, l, h in g: rang(f, x - .17, x + .17, y, .35 + h, .3)
    rang(f, -2.4, 1.2, .17, .35, .3); spots(6, 30)
@d
def opticien():
    estrade(.7, mat('blancl', 'F6F6F6', .25)); c = ['15161A', '5A3A22', '7A2A2A', 'C9A24A', '2F3E55', '8C8F92']; g = [(-2.2 + k * .42, .42, .3, .1 + .12 * (k * 3 % 4)) for k in range(9)]; plots([(x, y, l, h, .7) for x, y, l, h in g], mat(None, 'DDE6E8', .3)); [objet(lunettes(), x + a, y - .03, .7 + h + .01, 0, 1.15, c=pris(c)) for x, y, l, h in g for a in (-.07, .08)]; [objet(lunettes(), -2.3 + k * .2, .16, .71, 0, 1.15, c=pris(c)) for k in range(17)]; affiche(['#Voir', 'la ville', 'autrement'], -.4, .62, 1.75, .8, 1.0, '2F6E8A', 'FFFFFF', 'baton', 44); spots(5, 24, 'F6F4FF')
@d
def bijoutier():
    estrade(.8, I.CHF()); vel = mat('velours', '26304A', .95, tex='Fabric036', t=.3); boite(-2.45, 1.2, .08, .66, .8, .815, vel)
    for k in range(9): x = -2.2 + k * .4; h = .06 + .1 * (k * 2 % 3); boite(x - .12, x + .12, .36, .58, .815, .815 + h, vel, .01); g = I.LAITON() if k % 2 else I.INOX(); objet(forme('buste2', lambda: tour([(.0, .22), (.04, .215), (.045, .18), (.09, .12), (.11, .07), (.09, 0), (0, 0)], vel, 20)), x, .47, .815 + h, 0, (1, .5, 1)); objet(I._tore(.075, .004, g), x, .45, .815 + h + .115, rx=1.15); objet(I._tore(.012, .002, g), x - .1, .22, .87, rx=1.57); objet(petit(.05, .05, .05, vel, .006), x - .1, .22, .815); objet(petit(.05, .05, .05, vel, .006), x + .06, .2, .815); objet(I._tore(.03, .003, g), x + .06, .2, .87)
    spots(7, 22, 'FFF0D0')
@d
def pharmacie():
    estrade(.4, mat('blancl', 'F6F6F6', .25)); bx = boites('sante', (.10, .16), (.16, .28), 4, .12); rang(bx, -2.4, -1.2, .2, .4, .6); rang(bx, -.2, 1.2, .2, .4, .6); affiche(['#Bien', 'respirer', 'tout l’hiver'], -1.7, .5, 1.45, .8, 1.15, '3E9A6E', 'FFFFFF', 'baton', 46); affiche(['#Soleil', 'protégez', 'votre peau'], -.6, .5, 1.45, .8, 1.15, 'E8A72F', 'FFFFFF', 'baton', 46); affiche(['#Conseil', 'tension', 'vaccination'], .5, .5, 1.45, .8, 1.15, '2F7FB0', 'FFFFFF', 'baton', 46); spots(4, 18, 'F4F8FF')
@d
def coiffeur(): estrade(.35, I.CH()); rang(boites('douces', (.05, .07), (.16, .26), 6, .07), -2.3, -1.2, .3, .35, .5); objet(plante(1, .9, (.35, .1)), -.7, .35, .35, c='EDEBE6'); affiche(['#Coupe', 'couleur', 'barbe'], .5, .4, 1.3, .7, .95, '1C1D22', 'E8D2B8', 'titre', 50); rang(boites('douces', (.05, .07), (.16, .26), 6, .07), -.2, .9, .2, .35, .5); spots(4, 18)
@d
def banque(): [affiche(L, x, .3, 1.45, .85, 1.25, c, 'FFFFFF', 'baton', 46) for L, x, c in ((['#Projets', 'parlons-en', 'ensemble'], -1.9, '24506A'), (['#Habiter', 'mieux', 'plus tôt'], -.7, '2F6E5A'), (['#Épargner', 'simplement'], .5, 'B8562F'))]
@d
def agence_immo():
    for r in range(4):
        for k in range(6): x, z = -2.12 + k * .58, .75 + r * .47; boite(x - .25, x + .25, .2, .215, z - .185, z + .185, mat('led', 'F6F8FF', emet=1.2)); tableau(x, .2, z, .46, .33, mat(f'fi{(r * 6 + k) % 24}', r=.4, img=fiche((r * 6 + k) % 24)), None, ep=.0)
    for k in range(6): x = -2.12 + k * .58; [tube([(x + s, .21, .45), (x + s, .21, 3.2)], .0015, I.INOX()) for s in (-.2, .2)]
@d
def superette(): [affiche(L, x, .12, .95, .62, .85, c, e, 'etroit', 66) for L, x, c, e in ((['#1,20 €', 'le kilo'], -2.0, 'C8372D', 'FFF4D0'), (['#Frais', 'et local'], -1.2, '2F6E3A', 'FFFFFF'), (['#Ouvert', '7 j / 7'], .6, 'E0A526', '1C1D22'))]
@d
def tabac():
    estrade(.55, I.CHF()); mag = lambda y, z: [livre_face(-2.3 + k * .27, y, z, (k * 7 + int(y * 50)) % 32, .29) for k in range(13)]; mag(.16, .55); boite(-2.45, 1.2, .3, .66, .55, .78, I.CHF()); mag(.4, .78); spots(4, 18)
@d
def antiquaire():
    boite(-2.47, 1.22, .05, .7, 0, .12, mat(None, '6B3A36', .9, tex='Fabric036', t=.3)); pose('Armchair/8', -1.9, .42, .12, 20, h=.95); pose('Side Table/2', -1.2, .4, .12, h=.52); pose('Mantel Clock/1', -1.2, .4, .64, l=.3); pose('Vase/7', -.72, .35, .12, h=.55); pose('Console Table/7', -.1, .5, .12, 0, l=.9); pose('Candle Holder/1', -.4, .5, .9, h=.32); pose('Vintage Radio/1', 0, .48, .9, l=.36); pose('Abstract Sculpture/6', .3, .45, .9, h=.3); tableau(.85, .5, .75, .55, .7, im_toile(44, 300, 380, 'paysage'), I.LAITON(), marge=.06); boite(.55, 1.15, .5, .52, .12, .38, I.CHF()); pose('Globe/5', -1.55, .3, .12, h=.5) if 0 else None; spots(5, 26)
@d
def galerie(): tableau(-1.2, .5, 1.45, 1.5, 1.2, im_toile(75, 480, 384, 'taches'), I.NOIR(), marge=.02); boite(-.15, .15, .3, .6, 0, 1.05, mat('blancl', 'F6F6F6', .25)); pose('Abstract Sculpture/5', 0, .45, 1.05, h=.34); tableau(.8, .5, 1.45, .7, .95, im_toile(77, 280, 384, 'champ'), I.CH(), marge=.02); spots(5, 34)
@d
def deco():
    estrade(.4, I.CH()); g = [(-2.15, .42, .4, .15), (-1.65, .42, .4, .4), (-1.1, .42, .4, .25), (-.55, .42, .4, .5), (0, .42, .4, .1), (.5, .42, .4, .35), (.95, .42, .3, .2)]; plots([(x, y, l, h, .4) for x, y, l, h in g], mat(None, 'D9B9A0', .5)); [pose(k, x, y, .4 + h, R.uniform(0, 40), h=q) for (x, y, l, h), (k, q) in zip(g, (('Vase/3', .3), ('Table Lamp/5', .34), ('Vase/8', .42), ('Teapot/1', .2), ('Storage Basket/5', .42), ('Vase/1', .32), ('Candle Holder/1', .3)))]; [pose(R.choice(['Coffee Mug/1', 'Decorative Bowl/2', 's:decor_candle_a01', 'Teacup with Saucer/1', 's:decor_candle_e01']), -2.3 + k * .3, .18, .4, 0, h=.11) for k in range(12)]; spots(5, 26)
@d
def caviste():
    estrade(.35, I.CHF()); cs = mat('caisse', 'C9A070', .7, tex='Wood066', t=.8)
    for k in range(4): x = -2.05 + k * .8; h = .25 + .2 * (k % 2); boite(x - .33, x + .33, .32, .64, .35, .35 + h, cs, .004); [objet(bouteille((k + i) % 4), x - .25 + i * .125, .42 + .12 * (i % 2), .35 + h, c=['F0E8D4', '7A1F24', 'E4D5B0', '1F2A30'][k]) for i in range(5)]; [objet(bouteille(k % 3), x - .28 + i * .19, .18, .35, c=['E4D5B0', 'F0E8D4', '1F2A30', '7A1F24'][k]) for i in range(4)]
    spots(5, 24, 'FFD090')
@d
def chocolatier():
    estrade(.6, mat(None, '4A2C22', .3)); boite(-2.47, 1.22, .04, .67, .6, .62, I.MARBRE()); [(pose('Cake Stand/5' if k % 2 else 'Cake Stand/7', x, .42, .62, l=.32), [objet(petit(.03, .03, .02, OBJ(.3), .007), x + .1 * math.cos(a) * r, .42 + .1 * math.sin(a) * r, .62 + dim('Cake Stand/7')[2] * .32 / dim('Cake Stand/7')[0] + .003 + (1 - r) * .025, a, c=pris(['3A1E12', '5A3018', '2A140C', 'E8D2A8', '7A4A26'])) for r in (.35, .7, 1.1) for a in np.linspace(0, 6.28, int(4 + r * 7))]) for k, x in enumerate((-2.1, -1.2, -.3, .6))]
    for k in range(4): x = -1.65 + k * .9; [objet(petit(round(.24 - .05 * j, 2), round(.2 - .04 * j, 2), .07, OBJ(.35), .004), x, .46, .62 + j * .07, 0, c=['C49A4A', '4A2C22', '8C2F2B'][j]) for j in range(3)]
    [objet(petit(.028, .028, .018, OBJ(.35), .006), -2.35 + (k % 60) * .06, .12 + (k // 60) * .05, .62, c=pris(['3A1E12', '5A3018', '2A140C', 'E8D2A8', 'B8326A'])) for k in range(180)]; spots(5, 24)
@d
def cosmetique():
    estrade(.55, mat(None, 'F4E4DE', .3)); g = [(-2.1 + k * .46, .44, .32, .08 + .14 * (k * 2 % 3)) for k in range(8)]; plots([(x, y, l, h, .55) for x, y, l, h in g], mat(None, 'E9C9C2', .3)); c = ['F2D6CE', 'E8A89A', 'F6F2EC', 'C9A24A', '3A2A30', 'D9B8D0']; [objet(petit(.09, .05, R.choice((.16, .2, .24)), OBJ(.1, vernis=.9), .012), x + a, y, .55 + h, c=pris(c)) for x, y, l, h in g for a in (-.06, .07)]; [objet(petit(.05, .05, R.choice((.08, .12)), OBJ(.1, vernis=.9), .01), -2.35 + k * .11, .17, .55, c=pris(c)) for k in range(32)]; affiche(['#Peau', 'nue'], -.35, .63, 1.9, .9, .9, 'E8A89A', 'FFFFFF', 'titre', 70); spots(5, 26, 'FFF4EA')
@d
def vide_(): affiche(['#À LOUER', 'local commercial'], -.6, .06, 1.5, .9, .55, 'F6F2E6', 'B8281E', 'etroit', 44)
@d
def bureau(): [boite(-2.46 + k * .098, -2.46 + k * .098 + .082, .06, .064, .9, 3.0, mat('store', 'E9E6DC', .8)) for k in range(38)]
@d
def musique():
    estrade(.25, I.CHF()); [pose('Acoustic Guitar/%d' % (k % 3 + 1), 0, 0) if 0 else None for k in range(3)]; pose('Drum Kit/1', -1.6, .75, .25, 0, l=1.2) if 0 else None
    for k, (c, x, L) in enumerate((('Acoustic Guitar/1', -2.1, 1.0), ('Acoustic Guitar/3', -1.55, 1.0), ('Violin/1', -1.05, .62), ('Acoustic Guitar/2', -.55, 1.0), ('Violin/4', -.05, .62), ('Acoustic Guitar/1', .45, 1.0))):
        me = modele(c); q = me['dim']; s = L / max(q); o = objet(me, 0, 0, 0); o.matrix_world = Matrix.Translation((x, .42, .27)) @ Matrix.Rotation(-.2, 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Scale(s, 4) @ Matrix.Translation((q[0] / 2 if q[0] > q[1] else 0, 0, 0))
    pose('Trumpet/1', .85, .3, .25, 20, l=.5); pose('Metronome/1', .75, .5, .25, h=.22); spots(5, 26)
@d
def jouets():
    estrade(.45, mat(None, '6FB0C8', .5)); pose('Rocking Horse/1', -1.95, .38, .45, 70, h=.62); pose('Dollhouse/1', -1.0, .42, .45, 0, h=.7); pose('Toy Train Set/8', -.3, .2, .45, 0, l=.5); pose('Toy Train Set/1', .4, .2, .45, 0, l=.6); pose('Toy Robot Figure/1', .1, .45, .45, 0, h=.42); pose('Toy Car/1', .6, .5, .45, 30, l=.35); [objet(petit(.12, .12, .12, OBJ(.5), .008), .95 + (k % 2) * .13, .4 + .02 * k, .45 + (k // 2) * .12, .1 * k, c=pris('vives')) for k in range(6)]; pose('Toy Car/1', -1.45, .2, .45, -20, l=.28); spots(5, 26)
@d
def atelier_(): estrade(.5, I.CH()); [objet(sac(), -2.1 + k * .45, .35, .5, .1 * k, c=pris('mode')) for k in range(3)]; rang(chaussures(), -.7, .3, .35, .5, .3); pose('Garment Mannequin Torso/2', .75, .4, .0, 0, h=1.55); spots(4, 22)
