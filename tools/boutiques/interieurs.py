"""Intérieurs de commerces rendus par Blender (Cycles) : couleur + profondeur, lus en vraie perspective par le nuanceur du jeu.
   python3 tools/boutiques/interieurs.py [nom,nom…] [--brouillon]   -> /home/claude/raw/eq_boutiques/interieurs/<nom>.png (RVB + profondeur en alpha, 6,5 m = 255)
Prend lui-même le verrou commun, pièce par pièce. Cadre : vitrine 5 x 3,203 m dans le plan y = 0, œil à 5 m devant, 1,6 m de haut. Image 1024 x 656 (les premières pièces : 1280 x 820)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from garnir import *
import time, json
SORTIE = '/home/claude/raw/eq_boutiques/interieurs/'; W, H, PROF = 5., 3.203, 6.5
P = {}
def piece(ordre):
    def d(f): P[f.__name__] = (ordre, f); return f
    return d
CH, CHF, NOIR, INOX, LAITON = lambda: mat('chene', 'CDB48F', .5, tex='Wood066', t=1.2), lambda: mat('noyer', '85583A', .45, tex='Wood066', t=1.2), lambda: mat('noir', '18181A', .4), lambda: mat('inox', 'C8CACC', .2, 1), lambda: mat('laiton', 'C49A4A', .25, 1)
MARBRE = lambda: mat('marbre', 'F2F0EC', .15, tex='Marble001', t=1.2)
def coque(D=5.6, sol=('WoodFloor041', 2, 'FFFFFF', .6), mur='EFE9DE', fond_=None, gauche=None, droite=None, plafond='F4F1EA', plinthe='E8E4DA', jour=90, H=3.2, porte=True):
    def m(q): return q if isinstance(q, bpy.types.Material) else mat(None, q, .85) if isinstance(q, str) else mat(None, q[2] if len(q) > 2 else 'FFFFFF', q[3] if len(q) > 3 else .6, tex=q[0], t=q[1], brut=True)
    boite(-2.6, 2.6, -.2, D + .1, -.1, 0, m(sol)); boite(-2.6, 2.6, -.2, D + .1, H, H + .1, m(plafond)); g, d, f = m(gauche or mur), m(droite or mur), m(fond_ or mur)
    boite(-2.6, -2.495, -.2, D + .1, 0, H, g); boite(2.495, 2.6, -.2, D + .1, 0, H, d); boite(-2.6, 2.6, D, D + .1, 0, H, f)
    if plinthe:
        p = mat(None, plinthe, .5); boite(-2.495, -2.48, 0, D, 0, .1, p); boite(2.48, 2.495, 0, D, 0, .1, p); boite(-2.49, 2.49, D - .015, D, 0, .1, p)
    if jour: lampe(0, -.35, 1.7, jour, 'DCE8FF', l=(4.8, 3.), vise=(0, 5, .9))
def moulure(D=5.6, H=3.2, c='F4F1EA'):
    m = mat(None, c, .7)
    for x in (-2.44, 2.44): boite(x - .05, x + .05, 0, D, H - .11, H, m, .02)
    boite(-2.49, 2.49, D - .1, D, H - .11, H, m, .02)
def porte_fond(x, D, c='5A4636'):
    boite(x - .45, x + .45, D - .03, D, 0, 2.1, mat(None, c, .4)); boite(x - .52, x - .45, D - .05, D, 0, 2.17, mat(None, c, .5)); boite(x + .45, x + .52, D - .05, D, 0, 2.17, mat(None, c, .5)); boite(x - .52, x + .52, D - .05, D, 2.1, 2.17, mat(None, c, .5)); cyl(x + .36, D - .06, 1.0, 1.03, .03, LAITON(), 10)
def comptoir(x, y, l, m1, m2, h=.95, p=.6, rot=0, bande=None):
    with ici(x, y, rot):
        boite(-l / 2, l / 2, -p / 2, p / 2, .08, h - .04, m1, .005); boite(-l / 2 + .03, l / 2 - .03, -p / 2 + .04, p / 2 - .04, 0, .08, NOIR()); boite(-l / 2 - .02, l / 2 + .02, -p / 2 - .02, p / 2 + .02, h - .04, h, m2, .006)
        if bande: boite(-l / 2 + .02, l / 2 - .02, -p / 2 - .006, -p / 2, .1, .12, mat(None, bande, emet=8))
def vitrine_froide(x, y, l, garni, rot=0, n=2, m=None, h=1.3, lum='FFF0D8', p=.75):
    """banque réfrigérée vitrée : soubassement, étages garnis, glace"""
    m = m or mat('banque', 'E9E5DC', .35)
    with ici(x, y, rot):
        boite(-l / 2, l / 2, -p / 2, p / 2, .06, .5, m, .01); boite(-l / 2, l / 2, -p / 2, p / 2, h - .04, h, INOX(), .008)
        for s in (-1, 1): boite(s * l / 2 - .02, s * l / 2 + .02, -p / 2, p / 2, .5, h - .04, m)
        boite(-l / 2, l / 2, p / 2 - .02, p / 2, .5, h - .04, mat(None, 'F0E4CC', .6)); boite(-l / 2 + .03, l / 2 - .03, -p / 2 + .03, -p / 2 + .05, h - .06, h - .045, mat(None, lum, emet=14)); lampe(0, -.1, h - .08, 9 * l, lum, l=(l * .9, .15), vise=ici.pile[-1] @ Vector((0, 0, 0)))
        e = (h - .1 - .5) / n
        for k in range(n):
            z = .5 + k * e; pp = p - .06 - .16 * k
            boite(-l / 2 + .02, l / 2 - .02, p / 2 - .03 - pp, p / 2 - .03, z, z + .012, INOX() if k == 0 else mat('tablette', 'F2EEE6', .3)); boite(-l / 2 + .03, l / 2 - .03, p / 2 - .03 - pp + .01, p / 2 - .03 - pp + .02, z - .012, z - .004, mat(None, lum, emet=10)) if k else None
            with ici(0, p / 2 - .03): (garni[k % len(garni)] if isinstance(garni, (list, tuple)) else garni)(-l / 2 + .05, l / 2 - .05, pp, z + .013, e - .03)
        boite(-l / 2 + .01, l / 2 - .01, -p / 2, -p / 2 + .006, .5, h - .04, mat('glace2', 'FFFFFF', .02, verre=1.))
def panneau(x, y, z, l, h, L, face='fond', fond='1E2220', encre='EFE8D8', cadre='8A6238', t=40, px=520):
    if face == 'fond': ECRITS.append((x, y, z, l, h))
    im = image_np(f'pan_{abs(hash((tuple(L), fond))) % 10**8}', mots(L, int(px * l / h) if l > h else px, px if l > h else int(px * h / l), hxi(fond), hxi(encre), police=ECR, taille=t)); return tableau(x, y, z, l, h, im, mat(None, cadre, .5), face)
ECR = None; ECRITS = []   # panneaux écrits vus de face : (x, y, z, l, h)
hxi = lambda h: tuple(int(h[k:k + 2], 16) for k in (0, 2, 4))
def rangees(l, cles, prof, pas=.12, h=None, L=None, z=0, y0=-.1, dy=.13, rot=(70, 110)):
    n = max(1, int((prof - .1) / dy))
    return lambda x0, x1, p, zz, hh: [series(cles, pas, h, L, rot)(x0, x1, 2 * (.12 + j * dy), zz, hh) for j in range(n)]
def viennoiserie(cles, pas=.13, dy=.13, n=4, L=None, h=None, rot=(60, 120), grad=.05):
    return lambda x0, x1, p, z, hh: [(boite(x0, x1, -p + j * dy, -p + (j + 1) * dy + .01, z - .004, z + j * grad, mat('gradin', 'EFE6D4', .5)) if j else None, series(cles, pas, h, L, rot)(x0, x1, 2 * (p - .08 - j * dy), z + j * grad, hh)) for j in range(min(n, int(p / dy)))]
BAG, CRO, MICHE = ['s:food_prepared_baguette_%s01' % c for c in 'bcdf'], ['s:food_prepared_croissant_%s01' % c for c in 'abceg'], ['s:food_prepared_bread_' + c for c in ('farmerSourdough_a01', 'harvestBread_a01', 'multigrain_a01', 'sourdoughBatard_a01', 'sourdoughDeepScore_a01', 'scoredSpiral_a01', 'irishSoda_a01', 'panDiCasa_a01')]
GAT = ['s:food_prepared_cake_%s01' % c for c in 'acdefghi']; CHOC = ['s:food_processed_chocolate_%s01' % c for c in 'abcefgh']
FR = lambda n: 's:food_produce_' + n

@piece(0)
def boulangerie():
    coque(5., ('Tiles055', 1.6, 'FFFFFF', .3), 'EDE3D0', fond_=('Tiles011', 1.2, 'FFFFFF', .15)); moulure(5.)
    vitrine_froide(-.55, 3.0, 3.4, [viennoiserie(GAT, .15, .15, 4, h=.075), viennoiserie(CRO, .15, .16, 3, L=.13)], m=mat('bleuvert', '2F4F4A', .4)); comptoir(1.75, 3.0, 1.1, mat('bleuvert', '2F4F4A', .4), MARBRE()); pose('Cash Register/10', 1.75, 2.95, .95, 180)
    with ici(0, 5.):
        with ici(-.6): 
            etagere(3.2, 2.35, .4, 4, CH(), [rien, viennoiserie(MICHE, .27, .2, 1, L=.24), viennoiserie(MICHE, .27, .2, 1, L=.24), viennoiserie(MICHE, .27, .2, 1, L=.24)], lum='FFD9A0', z0=.4)
        for k in range(5):
            x = 1.35 + k * .22; pose('Storage Basket/1', x, -.22, 1.0, h=.32)
            for j in range(7): objet(modele(R.choice(BAG)), x + R.uniform(-.05, .05), -.22 + R.uniform(-.05, .05), 1.30, 0, .55 / max(dim(BAG[0])[:2]) * 1.0, ry=math.pi / 2 + R.uniform(-.12, .12), rx=R.uniform(-.1, .1))
        boite(1.2, 2.45, -.4, 0, .1, 1., mat('bleuvert', '2F4F4A', .4))
    panneau(-1.2, 4.98, 2.78, 1.9, .5, ['#Pain au levain', 'cuit sur place'], t=64); panneau(1.75, 4.98, 2.5, 1.0, .75, ['#Du jour', 'Tarte pralines', 'Brioche'], t=58)
    for x in (-1.6, -.4, .8): suspension(x, 2.9, 2.15, 32, 'Pendant Light/4')
    with ici(2.45, 1.3, -90): etagere(1.5, 1.9, .3, 4, CH(), [bocaux(), boites('douces'), bocaux(), boites('vives')])
    encastres(D=5., ny=2)
@piece(0)
def boucherie():
    coque(5., ('Tiles055', 1.4, 'F0EEE8', .3), mat('faience', 'FFFFFF', .12, tex='Tiles133A', t=1.4), plafond='F6F6F4'); viande = ['s:food_prepared_steak_c01', 's:food_prepared_steak_h01']
    def bacs(x0, x1, p, z, h):
        x = x0
        while x < x1 - .3:
            boite(x + .01, x + .33, -p + .03, -.05, z, z + .02, mat('email', 'F4F4F2', .2)); viennoiserie(viande, .15, .13, 4, L=.16)(x + .02, x + .32, p, z + .02, h); x += .35
    def saucisses(x0, x1, p, z, h):
        for k in range(int((x1 - x0) / .06)): objet(forme('sauc', lambda: tour([(0, 0), (.02, .01), (.024, .05), (.024, .14), (.018, .18), (0, .19)], mat('sauc', '8E3B2C', .35), 10)), x0 + .03 + k * .06, -p + .1, z + .025, 0, rx=-math.pi / 2, s=1.2)
    vitrine_froide(-.5, 2.7, 3.9, [bacs, saucisses], m=mat('rouge', '8A1E1E', .3), n=2, lum='FFE6DC', p=.95); comptoir(2.0, 2.7, .9, mat('rouge', '8A1E1E', .3), MARBRE()); pose('Kitchen Scale/2', 1.95, 2.7, .95, 180); pose('Deli Slicer/7', -1.6, 4.4, .95, 200)
    comptoir(-.4, 4.5, 3.6, INOX(), CH(), p=.7)
    tube([(-2.3, 4.7, 2.35), (2.3, 4.7, 2.35)], .015, INOX())
    for k in range(17):
        x = -2.15 + k * .27; g = k % 3; objet(forme(('jam', g), lambda: tour([(0, -.62), (.05, -.6), (.10, -.48), (.115, -.34), (.07, -.15), (.03, -.05), (.012, 0)] if g == 0 else [(0, -.46), (.028, -.44), (.034, -.3), (.034, -.1), (.012, 0)] if g == 1 else [(0, -.3), (.06, -.27), (.07, -.15), (.05, -.05), (.01, 0)], mat(('j%d' % g), ('B5764A', '6E2C22', 'C9A98A')[g], .5, tex='Leather009', t=.3), 14)), x, 4.7, 2.33, R.uniform(0, 6), s=(1, .75, 1) if g == 0 else 1)
    porte_fond(1.7, 5., 'E8E6E0'); encastres(D=5., ny=3, W=26, c='FFEFE4'); panneau(-.6, 4.98, 2.78, 2.4, .42, ['#Viandes de la région'], fond='F4F1EA', encre='7A1A1A', t=70)
@piece(0)
def fromager():
    coque(5., ('Tiles066', 1.1, 'F0E0D0', .5), 'E9E2D2', fond_=('Bricks083', 2.4, 'D9C49C')); from_ = [('E9D7A6', 'F2E6C2'), ('D9A441', 'E8BE5A'), ('F1ECDD', 'F6F2E6'), ('B98A4E', 'E9D08F'), ('E7E3D8', 'EFEBDD'), ('C97F3A', 'F0D68A')]
    def meules(gros):
        def f(x0, x1, p, z, h):
            x = x0 + .02
            while x < x1 - .1:
                r = R.choice((.16, .13) if gros else (.055, .07, .09, .045)); a, b = R.choice(from_); hh = min(h - .04, r * R.uniform(.45, .8)); m, i = mat(None, a, .8, tex='Rock054', t=.3, rel=.4), mat(None, b, .5)
                for j in range(1 if gros else max(1, int((p - .06) / (2 * r + .015)))):
                    for e in range(max(1, min(3, int((h - .03) / hh))) if gros else 1):
                        q = R.random(); yy = -p + .05 + r + j * (2 * r + .015); n = 28; a1 = 2 * math.pi if q < .6 else R.uniform(3.4, 5.4); t = [a1 * k / n - 1.57 + (2 * math.pi - a1) / 2 for k in range(n + 1)]
                        V = [(0, 0, 0), (0, 0, hh)] + [(r * math.cos(u), r * math.sin(u), zz) for u in t for zz in (0, hh)]; F1 = [(2 + 2 * k, 4 + 2 * k, 5 + 2 * k, 3 + 2 * k) for k in range(n)] + [(1, 3 + 2 * k, 5 + 2 * k) for k in range(n)]; objet(maillage('fr', V, F1, m), x + r, yy, z + e * hh)
                        if q >= .6: objet(maillage('fc', V, [(0, 2, 3, 1), (0, 1, 2 * n + 3, 2 * n + 2)], i), x + r, yy, z + e * hh)
                if not gros: objet(petit(.05, .003, .035, mat('etiq', 'F6F2E6', .7), .001), x + r, -p + .035, z + .0, 0)
                x += 2 * r + .02
        return f
    vitrine_froide(-.4, 2.8, 3.8, [meules(False), meules(False)], m=CHF(), n=2, p=.9); comptoir(2.05, 2.8, .85, CHF(), MARBRE()); pose('Kitchen Scale/1', 2.0, 2.8, .95, 180); pose('Cheese Dome/6', -1.6, 2.8, 1.3); pose('Cheese Dome/1', .3, 2.85, 1.3)
    with ici(-.7, 5.): etagere(3.3, 2.4, .42, 5, CHF(), [meules(True)] * 5, lum='FFDDA8')
    with ici(-2.49, 1.2, 90): etagere(1.7, 2.1, .3, 5, CHF(), [bouteilles(), bocaux(), bouteilles(), boites('douces')])
    porte_fond(1.8, 5.); [suspension(x, 2.6, 2.2, 34, 'Pendant Light/7') for x in (-1.5, -.2, 1.1)]; encastres(D=5., ny=2); panneau(1.7, 4.97, 2.6, 1.1, .6, ['#Affinage', 'Saint-Marcellin', 'Rigotte', 'Brillat'], t=40)
@piece(0)
def fleuriste():
    coque(5., ('Concrete034', 2.2, 'D9D6CF'), 'E3E6DC', gauche=('Bricks059', 1.8, 'F0EEE8')); fl = 'E9577A F4C7D2 F7F3EA E8A72F C8372D 8E5BB5 F2E27A E8743C B8326A'.split(); zinc = mat('zinc', 'A9ADB0', .45, .8)
    seau = lambda: forme('seau', lambda: tour([(0, .0), (.10, 0), (.135, .32), (.142, .32), (.142, .33), (.128, .33), (.095, .02), (0, .02)], zinc, 20))
    for rang, (y, z, n) in enumerate(((1.1, 0, 9), (1.55, .3, 9), (2.0, .6, 9))):
        if z: boite(-2.45, .75, y - .2, y + .2, 0, z, CH())
        for k in range(n): x = -2.25 + k * .355; objet(seau(), x, y, z); objet(bouquet(R.randint(0, 5), .42), x, y, z + .14, R.uniform(0, 6), 1.15, c=R.choice(fl))
    comptoir(1.4, 3.5, 1.9, CH(), CH()); pose('Cash Register/1', 1.9, 3.45, .95, 180); objet(bouquet(2, .42), 1.0, 3.5, 1.05, 0, 1.1, c='F4C7D2'); pose('Vase/5', 1.0, 3.5, .95, h=.24)
    with ici(-.8, 5.): etagere(3., 2.5, .4, 4, CH(), [lambda x0, x1, p, z, h: [objet(plante(k % 4, .5), x0 + .25 + k * .42, -.2, z, R.uniform(0, 6), h / .62, c=pris(['B8562F', 'EDEBE6', '5C6B5A'])) for k in range(int((x1 - x0) / .42))], series(['Vase/1', 'Vase/3', 'Vase/5', 'Vase/8', 'Vase/2'], .3, h=.34)])
    for x, y, h in ((2.1, 1.0, 1.9), (2.1, 4.6, 2.2), (.95, 1.2, 1.2)): objet(plante(int(h * 10) % 5, h, (.42, .13)), x, y, 0, c='EDEBE6')
    [suspension(x, y, 2.2, 38, 'Pendant Light/7') for x, y in ((-1.2, 1.6), (.4, 2.6), (1.5, 3.4))]; [objet(plante(3, .5), x, 3, 2.35, 0, 1.1, c='B8562F') for x in (-2., -1.)]; encastres(D=5., ny=2, W=16)
@piece(0)
def librairie():
    coque(6., ('WoodFloor051', 2.2, 'E8DCC8'), 'E4DCCB', plafond='EFEBE2'); m = CHF()
    for s in (-1, 1):
        for y in (1.0, 2.75, 4.5):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, 2.6, .28, 7, m, livres())
    with ici(-.75, 6.): etagere(3.2, 2.7, .3, 7, m, livres())
    for x, y in ((-.55, 1.5), (.75, 3.0)):
        pose('Dining Table/1', x, y, 0, l=1.5); z = dim('Dining Table/1')[2] * 1.5 / dim('Dining Table/1')[0]
        for i in range(6):
            for j in range(3):
                n = R.randint(1, 6); c = pris('livres'); [objet(petit(.14, .20, .022, OBJ(.5), .002), x - .6 + i * .24, y - .25 + j * .25, z + q * .022, R.uniform(-.06, .06), c=c) for q in range(n)]
    pose('Armchair/2', 1.35, 1.2, 0, -30, h=1.0); pose('Floor Lamp/1', 1.95, 1.9, 0, h=1.6); lampe(1.95, 1.9, 1.5, 24); comptoir(1.55, 5.0, 1.4, m, CH()); pose('Cash Register/8', 1.7, 5., .95, 180)
    [suspension(x, y, 2.35, 40, 'Pendant Light/9') for x, y in ((-.6, 1.6), (.8, 3.1), (-.6, 4.5))]; panneau(1.6, 5.98, 2.5, 1.1, .6, ['#Lectures', 'polars, poésie, BD'], t=58)
def _mannequin(x, y, rot=0, c='E8E2D6', c2='2F3E55', robe=False, z=0, h=1.78):
    """mannequin sur socle : corps lisse sans bras, habillé"""
    with ici(x, y, rot, z):
        s = h / 1.78; b = mat('manneq', 'EFECE6', .35); cyl(0, 0, 0, .012, .17, mat(None, 'D8DADC', .15, 1), 28)
        t = forme(('corps', robe), lambda: _corps(robe)); objet(t, 0, 0, .02, 0, s, c=c)
        if not robe: objet(forme('bas', _bas), 0, 0, .02, 0, s, c=c2)
def _loft(P, m, n=20, pl=0., nom='l', ph=0):
    """sections elliptiques [(z, cx, cy, rx, ry)…]"""
    V, F = [], []
    for i, (z, cx, cy, a, b) in enumerate(P): V += [(cx + a * math.cos(q) * (1 + pl * i / len(P) * math.sin(7 * q + ph)), cy + b * math.sin(q) * (1 + pl * i / len(P) * math.sin(7 * q + ph)), z) for q in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    for i in range(len(P) - 1): F += [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for j in range(n)]
    F += [tuple(range(n)), tuple(range((len(P) - 1) * n, len(P) * n))[::-1]]; return maillage(nom, V, F, m, lisse=True)
def _corps(robe):
    b = mat('manneq', 'EFECE6', .35); t = OBJ(.9, tex='Fabric036', t=.35); L = [_loft([(1.78, 0, .01, .02, .03), (1.765, 0, .01, .055, .07), (1.72, 0, .005, .075, .092), (1.65, 0, -.005, .075, .095), (1.58, 0, -.02, .058, .075), (1.55, 0, 0, .05, .055), (1.47, 0, .012, .052, .055)], b)]
    if robe: L.append(_loft([(1.47, 0, .01, .07, .055), (1.44, 0, .01, .17, .075), (1.38, 0, .0, .195, .10), (1.27, 0, -.015, .165, .125), (1.12, 0, .0, .13, .095), (1.02, 0, .0, .155, .11), (.92, 0, .0, .18, .125), (.70, 0, 0, .23, .17), (.48, 0, 0, .27, .20), (.47, 0, 0, .25, .18)], t, 34, .10)); L += [_loft([(.5, s * .085, 0, .06, .06), (.35, s * .085, .01, .052, .055), (.12, s * .08, .01, .035, .04), (.05, s * .08, 0, .04, .05), (.0, s * .08, -.04, .04, .10)], b, 14) for s in (-1, 1)]
    else: L.append(_loft([(1.49, 0, .01, .07, .06), (1.46, 0, .01, .18, .085), (1.40, 0, .0, .215, .11), (1.27, 0, -.01, .19, .125), (1.12, 0, .0, .17, .115), (.98, 0, .0, .185, .125), (.86, 0, 0, .195, .13), (.855, 0, 0, .18, .12)], t, 30, .05)); L += [_loft([(1.43, s * .20, .01, .055, .06), (1.30, s * .245, .01, .052, .055), (1.12, s * .265, .0, .045, .05), (.98, s * .265, -.03, .04, .045), (.86, s * .255, -.06, .034, .038)], t, 14) for s in (-1, 1)]
    return fond(L)
def _bas(): return fond([_loft([(.90, s * .075, 0, .11, .12), (.75, s * .09, 0, .088, .10), (.5, s * .09, .01, .066, .075), (.2, s * .085, .015, .058, .062), (.06, s * .085, .01, .062, .068), (.05, s * .085, .0, .05, .06), (0, s * .085, -.05, .042, .12)], OBJ(.9, tex='Fabric036', t=.35), 16) for s in (-1, 1)])
def _mode(m, pal, mur, sol, genre, fond_, D=5.8):
    coque(D, sol, mur, fond_=fond_)
    for s in (-1, 1):
        for y in (1.2, 3.2):
            with ici(s * 2.2, y, 90): tringle(1.6, 1.7, genre, pal, .05, m, pied=False); tube([(-.8, 0, 1.7), (-.8, -.28 * s * -1, 1.7)], .01, m); tube([(.8, 0, 1.7), (.8, .28 * s, 1.7)], .01, m)
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, .42, .3, 1, CH(), pulls(pal), z0=.05, dos=False); boite(-.85, .85, -.3, 0, 1.95, 1.975, CH()); sacs(pal)(-.8, .8, .3, 1.975, .5)
    with ici(-1.1, D): etagere(2.4, 2.3, .38, 5, CH(), [pulls(pal), chaussures(pal), pulls(pal), sacs(pal), pulls(pal)], lum='FFE4BE')
    pose('Dining Table/1', 0, 2.2, 0, l=1.3); z = dim('Dining Table/1')[2] * 1.3 / dim('Dining Table/1')[0]
    with ici(0, 2.4): pulls(pal)(-.6, .6, .4, z, .3)
    comptoir(1.55, D - 1., 1.5, mat(None, 'EFEAE0', .4), CH()); pose('Cash Register/10', 1.6, D - 1., .95, 180); pose('Cheval Mirror/4', -1.6, 3.9, 0, 30, h=1.7)
    rail_spots(-1.2, .5, D - .6, 5, 60, (-1.0, .1)); rail_spots(1.2, .5, D - .6, 5, 60, (1.0, .1)); encastres(D=D, ny=2, W=14)
@piece(1)
def mode_femme():
    _mode(LAITON(), 'douces', 'F1EAE2', ('WoodFloor041', 2, 'F2E6D4'), ('robe', 'chemise', 'manteau'), 'E3CFC4'); _mannequin(-1.25, 1.0, 15, 'C9707A', robe=True); _mannequin(1.15, 1.3, -20, 'E9DFD2', '6B6F5A')
@piece(1)
def mode_homme():
    _mode(NOIR(), 'sombres', 'D8D3CA', ('Concrete034', 2.4, 'BDB8B0'), ('chemise', 'manteau', 'pantalon'), ('Bricks059', 1.8, 'CFC8BE')); _mannequin(-1.15, 1.1, 10, '23303A', '4A4B4D'); _mannequin(1.3, 1.0, -15, '7A6A58', '1C1D22'); objet(plante(1, 1.7, (.42, .12)), 2.0, 4.9, 0, c='3A3A3C')
@piece(1)
def mode_vive():
    _mode(mat('blancm', 'F4F4F2', .3), 'vives', 'F6F5F2', ('Terrazzo003', 1.6, 'F4F2EE'), ('chemise', 'robe', 'pantalon'), 'F2C94C'); _mannequin(-1.3, 1.0, 10, 'C8372D', robe=True); _mannequin(-.6, 1.25, -5, '2B6CA3', 'E9E4D8'); _mannequin(1.35, 1.1, -10, 'E0A526', '1F2A44')
@piece(1)
def chaussures_():
    coque(5.4, ('WoodFloor051', 2, 'DCC9AC'), 'ECE5DA', fond_='6B4A3A')
    for s in (-1, 1):
        for y in (1.3, 3.3):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.85, 2.3, .3, 6, CH(), chaussures(), lum='FFE4BE')
    with ici(0, 5.4): etagere(4.4, 2.4, .32, 6, CH(), [boites('douces', (.3, .32), (.11, .13), 6, .2), chaussures(), chaussures(), chaussures(), boites('mode', (.3, .32), (.11, .13), 6, .2)], lum='FFE4BE')
    pose('Restaurant Booth/5', 0, 2.6, 0, 180, l=1.5); pose('Sofa/6', 0, 1.5, 0, 180, l=1.7); pose('Wall Mirror/2', 0, .9, 0, 0, h=.6) if 0 else None; comptoir(1.2, 4.5, 1.3, CHF(), CH()); pose('Cash Register/8', 1.2, 4.5, .95, 180); rail_spots(-1.3, .5, 5, 5, 60, (-1, 0)); rail_spots(1.3, .5, 5, 5, 60, (1, 0)); encastres(D=5.4, ny=2, W=16); pose('Chandelier/3', 0, 2.2, 2.35, h=.8); lampe(0, 2.2, 2.5, 50)
@piece(1)
def opticien():
    coque(5.2, ('WoodFloor041', 2, 'E9E2D6'), 'F4F5F5', fond_='DDE6E8', plafond='F8F8F8'); lun = lambda x0, x1, p, z, h: [objet(lunettes(), x0 + .1 + k * .19, -p * .6, z + .008, 0, 1.12, c=pris(['15161A', '5A3A22', '7A2A2A', 'C9A24A', '2F3E55', '8C8F92'])) for k in range(int((x1 - x0) / .19))]
    for s in (-1, 1):
        for y in (1.2, 3.1):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, 2.25, .2, 10, mat('blancl', 'F6F6F6', .25), lun, lum='F4F8FF', z0=.7); boite(-.85, .85, -.3, 0, .05, .68, mat('blancl', 'F6F6F6', .25))
    with ici(-.5, 5.2): etagere(3.4, 2.25, .2, 10, mat('blancl', 'F6F6F6', .25), lun, lum='F4F8FF', z0=.7); boite(-1.7, 1.7, -.35, 0, .05, .68, CH())
    for x, y in ((-.9, 2.2), (.9, 3.3)):
        pose('Computer Desk/2', x, y, 0, l=1.2); pose('Accent Chair/1', x, y - .7, 0, 180, h=.82); pose('Accent Chair/1', x, y + .7, 0, 0, h=.82); pose('Computer Monitor/2', x - .3, y, .75, 160, l=.45); pose('Table Lamp/5', x + .4, y, .75, h=.3)
    paves_led(D=5.2, W=26); panneau(1.9, 5.18, 1.75, .6, .85, ['#E', '#F P', 'T O Z', 'L P E D', 'P E C F D'], fond='FAFAFA', encre='18181A', t=52); porte_fond(1.9, 5.2, 'DDE6E8') if 0 else None
@piece(1)
def bijoutier():
    coque(4.8, ('Marble001', 2, 'F2EEE6', .12), '2B2A33', plafond='EFEBE4', plinthe='1C1B22'); moulure(4.8, c='C9B27A'); vel = mat('velours', '26304A', .95, tex='Fabric036', t=.3)
    def bijoux(x0, x1, p, z, h):
        x = x0 + .1
        while x < x1 - .05:
            k = R.random(); g = LAITON() if R.random() < .6 else INOX()
            if k < .5: objet(forme('buste', lambda: tour([(.0, .16), (.03, .155), (.035, .13), (.07, .09), (.085, .05), (.07, 0), (0, 0)], vel, 16)), x, -p / 2, z, s=(1, .5, 1)); objet(forme(('coll', g.name), lambda: _tore(.055, .003, g)), x, -p / 2 - .012, z + .085, rx=1.15)
            elif k < .8: objet(petit(.09, .07, .05, vel, .008), x, -p / 2, z); objet(forme(('bag', g.name), lambda: _tore(.011, .002, g)), x, -p / 2, z + .06, rx=1.57)
            else: objet(forme('montre', lambda: fond([tour([(0, 0), (.02, 0), (.021, .008), (0, .009)], mat('cadran', 'F4F1E8', .2), 20), _tore(.035, .006, OBJ(.5))])), x, -p / 2, z + .04, rx=1.2, c=pris('sombres'))
            x += .15
    for s in (-1, 1):
        for y in (1.2, 3.):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.6, 2.2, .3, 4, CHF(), bijoux, lum='FFF0D0', z0=.85); boite(-.8, .8, -.36, 0, .05, .85, CHF())
    with ici(-.0, 4.8): etagere(3.6, 2.3, .3, 4, CHF(), bijoux, lum='FFF0D0', z0=.95); boite(-1.8, 1.8, -.36, 0, .05, .95, CHF())
    vitrine_froide(-.2, 2.7, 2.8, bijoux, m=CHF(), n=2, h=1.0, p=.55); pose('Armchair/8', -.8, 1.7, 0, 180, h=.95); pose('Armchair/8', .5, 1.7, 0, 180, h=.95); pose('Chandelier/2', 0, 2.4, 2.2, h=.95); lampe(0, 2.4, 2.35, 70); encastres(D=4.8, ny=3, W=16)
def _tore(R0, r, m, n=28, k=8):
    V = [((R0 + r * math.cos(b)) * math.cos(a), (R0 + r * math.cos(b)) * math.sin(a), r * math.sin(b)) for a in np.linspace(0, 2 * np.pi, n, endpoint=False) for b in np.linspace(0, 2 * np.pi, k, endpoint=False)]
    return maillage('to', V, [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)], m, lisse=True)
@piece(1)
def pharmacie():
    coque(5.4, ('Tiles043', 1.6, 'FFFFFF', .3), 'F6F8F7', plafond='F8F9F8', fond_='DFEDE6'); bl = mat('blancl', 'F6F6F6', .25); bx = boites('sante', (.05, .11), (.07, .16), 6, .1)
    for s in (-1, 1):
        for y in (1.1, 2.9):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, 2.2, .3, 6, bl, bx, lum='F4F8FF'); boite(-.85, .85, -.3, -.28, 2.22, 2.5, mat(None, '3E9A6E', .4))
    with ici(0, 5.4): etagere(4.6, 2.5, .3, 8, bl, bx, lum='F4F8FF')
    for x in (-1.4, .1, 1.6): comptoir(x, 4.1, 1.2, bl, mat(None, 'DCEBE4', .2), 1.02, .55, bande='A8F0CC'); pose('Computer Monitor/2', x + .2, 4.1, 1.02, 190, l=.4)
    for x in (-.8, .8): pose('Gondola Shelf/2', x, 2.0, 0, 90, h=1.35); [bx(0, 0, 0, 0, 0)] if 0 else None
    for x in (-.8, .8):
        for s in (-1, 1):
            with ici(x, 2.0, 90 * s): [bx(-.45, .45, .28, z, .24) for z in (.2, .5, .78, 1.06)]
    paves_led(D=5.4, W=30); boite(-.55, .55, 5.36, 5.4, 2.75, 2.92, mat(None, '3ED08A', emet=3)); boite(-.085, .085, 5.36, 5.4, 2.28, 3.38, mat(None, '3ED08A', emet=3)) if 0 else None
@piece(1)
def coiffeur():
    coque(5.4, ('WoodFloor041', 2, 'D9CDBC'), 'EFEBE4', gauche='C9D3CE', plafond='F6F4F0')
    for s in (-1, 1):
        for y in (1.2, 2.6, 4.0):
            with ici(s * 2.49, y, 90 if s < 0 else -90):
                boite(-.4, .4, -.03, 0, .95, 2.15, mat('miroir', 'E8ECEE', .02, 1)); [boite(a, b, -.035, 0, c, d, mat(None, 'FFE9CC', emet=5)) for a, b, c, d in ((-.43, -.4, .95, 2.15), (.4, .43, .95, 2.15))]; boite(-.5, .5, -.3, 0, .82, .86, CH()); series(['s:food_processed_jam_a01'], .5, h=.1)(-.4, .4, .3, .86, .3) if 0 else boites('douces', (.04, .06), (.12, .2), 2, .05)(-.38, .1, .2, .86, .3)
            pose('o:old-barber-chair-a200eda7', s * 1.55, y, 0, 90 if s < 0 else -90, h=1.15)
    comptoir(0, 4.7, 1.6, CH(), MARBRE()); pose('Cash Register/10', .2, 4.7, .95, 180); 
    with ici(0, 5.4): etagere(2.4, 2.3, .28, 6, CH(), boites('douces', (.05, .07), (.14, .22), 6, .07), lum='FFE4BE')
    [suspension(x, y, 2.3, 34, 'Pendant Light/2') for x, y in ((-.9, 1.4), (.9, 1.4), (-.9, 3.4), (.9, 3.4))]; encastres(D=5.4, ny=3, W=18); objet(plante(2, 1.5, (.4, .1)), 2.1, 5.0, 0, c='EDEBE6')
def _bar_fond(D, w=3.6, x=-.4, m=None):
    m = m or CHF()
    with ici(x, D): boite(-w / 2, w / 2, -.5, 0, 0, .95, m); etagere(w, 2.7, .28, 5, m, [rien, bouteilles((0, 1, 2, 3), pas=.095), bouteilles((3, 1, 2), pas=.095), bouteilles((0, 2, 3), pas=.095), series(['Wine Glass/1', 'Wine Glass/2', 'Drinking'][:2], .1, h=.19)], z0=.5, lum='FFC98A')
@piece(2)
def cafe():
    D = 6.; coque(D, ('Tiles131', .9, 'FFFFFF', .4), 'E9DEC8', gauche=('Wood066', 1.4, 'E0C8B0')); moulure(D); _bar_fond(D); comptoir(-.4, 4.6, 3.6, CHF(), mat('zincbar', 'B9BDC0', .25, 1), 1.08, .65); pose('Commercial Espresso Machine/3', -1.3, 4.65, 1.08, 180); pose('Beer Tap/7', .4, 4.55, 1.08, 180); pose('Commercial Coffee Grinder/1', -.55, 4.7, 1.08, 180); pose('Cake Stand/3', 1.05, 4.55, 1.08)
    for k in range(5): pose('Swivel Bar Stool/5', -1.9 + k * .72, 4.0, 0, R.uniform(0, 90), h=.76)
    for x, y in ((-1.85, .9), (-1.85, 2.0), (-1.85, 3.1), (.2, 1.1), (.35, 2.5), (1.75, 1.0), (1.8, 2.3), (1.8, 3.4)): table_mise(x, y, 'Bistro Table/1', 'Dining Chair/8', 2, couvert=False, rot=R.uniform(-15, 15)); objet(modele('Teacup with Saucer/1'), x + .1, y - .1, dim('Bistro Table/1')[2], 0, .15 / dim('Teacup with Saucer/1')[0])
    for k in range(3): pose('Wall Mirror/2', 2.47, 1.1 + k * 1.3, 1.3, -90, h=1.0); tableau(-2.49, 1.2 + k * 1.4, 1.75, .5, .7, im_toile(20 + k, 280, 384), LAITON(), 'g')
    [suspension(x, y, 2.3, 36, 'Pendant Light/2', 'FFC98A') for x, y in ((-1.7, 1.4), (-1.7, 3.0), (.3, 1.7), (1.8, 1.6), (1.8, 3.2), (-1.2, 4.5), (0, 4.5), (1.1, 4.5))]; panneau(1.9, D - .02, 2.0, .8, 1.1, ['#Café', 'express', 'noisette', 'crème', 'chocolat', 'tartines'], t=54)
@piece(2)
def bouchon():
    D = 5.8; coque(D, ('Tiles066', 1.1, 'FFFFFF', .5), 'E6D3AC', gauche=('Bricks083', 2.4, 'E2C894'), plafond='D8C7A2'); vichy = image_np('vichy', _vichy((168, 34, 34))); nap = mat('nappev', r=.9, img=vichy); nap = _nappe('nv', vichy)
    boite(-2.49, -2.46, 0, D, 0, 1.15, CHF()); boite(2.46, 2.49, 0, D, 0, 1.15, CHF()); [boite(-2.5, 2.5, y - .09, y + .09, 3.02, 3.2, CHF()) for y in (.6, 1.8, 3.0, 4.2, 5.4)]
    for x, y in ((-1.75, .95), (-1.75, 2.35), (-1.75, 3.8), (-.05, 1.2), (-.05, 2.75), (1.7, .95), (1.7, 2.35), (1.7, 3.8)): table_mise(x, y, 'Dining Table/10', 'Dining Chair/4', 2, nap, h_ch=.9); objet(bouteille(1), x + .22, y + .1, .75, c='E4D5B0')
    _bar_fond(D, 2.6, -1.0); comptoir(-1.0, 4.75, 2.5, CHF(), mat('zincbar', 'B9BDC0', .25, 1), 1.05, .5); porte_fond(1.3, D); [tableau(-2.49, y, 1.95, l, h, im_toile(k, int(300 * l / h), 300, 'paysage'), CHF(), 'g') for k, (y, l, h) in enumerate(((.9, .5, .4), (1.9, .4, .55), (2.9, .6, .45), (4., .4, .5)))]; [tableau(2.49, y, 1.95, l, h, im_toile(k + 9, int(300 * l / h), 300), LAITON(), 'd') for k, (y, l, h) in enumerate(((.8, .4, .5), (3.2, .45, .6)))]
    panneau(2.485, 2.0, 1.95, 1.1, .9, ['#Aujourd’hui', 'Quenelle de brochet', 'Tablier de sapeur', 'Saucisson brioché', 'Cervelle de canut', 'Tarte aux pralines'], 'd', t=44); [suspension(x, y, 2.2, 34, 'Pendant Light/9', 'FFBE7A') for x, y in ((-1.7, 1.6), (0, 2.0), (1.7, 1.6), (-1.7, 3.6), (1.7, 3.6), (-1., 4.7))]
    with ici(-2.2, 5.0): [objet(forme('cuivre', lambda: tour([(0, 0), (.12, 0), (.14, .02), (.14, .1), (.145, .1), (.145, .11), (.13, .11), (.13, .02), (0, .02)], mat('cuivre', 'C8743C', .25, 1), 24)), .25 * k, .7, 2.4, rx=-1.3) for k in range(5)]
def _vichy(c, n=512, k=16):
    im = np.full((n, n, 3), 244, np.float32); a = (np.arange(n) // (n // (2 * k)) % 2).astype(np.float32); q = (a[None] + a[:, None]) / 2; return (im * (1 - q[..., None]) + np.array(c) * q[..., None]).astype(np.uint8)
def _nappe(nom, img, t=.6):
    M = bpy.data.materials.new(nom); M.use_nodes = True; N, L = M.node_tree.nodes, M.node_tree.links; g = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / t,) * 3; i = N.new('ShaderNodeTexImage'); i.image = img; i.projection = 'BOX'; L.new(g.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], i.inputs[0]); L.new(i.outputs[0], N['Principled BSDF'].inputs[0]); N['Principled BSDF'].inputs['Roughness'].default_value = .95; return M
@piece(2)
def restaurant():
    D = 6.; coque(D, ('WoodFloor051', 2.2, 'B89672'), 'E8E1D5', gauche=('Bricks083', 2.6, 'DCC59E'), fond_='3F4F48', plafond='EFEAE0'); blanc = mat('nappeb', 'F4F1EA', .95, tex='Fabric036', t=.4)
    for x, y in ((-1.7, 1.0), (-1.7, 2.5), (-1.7, 4.0), (.1, 1.4), (.1, 3.0), (1.75, 1.0), (1.75, 2.5), (1.75, 4.0)): table_mise(x, y, 'Dining Table/10', 'Dining Chair/5' if x < 2 and False else 'Stacking Banquet Chair/9', 2, blanc)
    for y in (1.7, 3.3): pose('Restaurant Booth/5', 2.2, y, 0, -90, l=1.5) if 0 else None
    comptoir(-.6, 5.3, 2.6, CHF(), MARBRE(), 1.1, .5, bande='FFC98A'); _bar_fond(D, 2.6, -.6); objet(plante(0, 1.9, (.45, .14)), 2.05, 5.4, 0, c='3A3A3C'); objet(plante(3, 1.5, (.4, .1)), -2.1, 5.3, 0, c='EDEBE6'); tableau(2.49, 1.8, 1.85, 1.1, 1.1, im_toile(4, 384, 384, 'champ'), NOIR(), 'd'); tableau(2.49, 3.6, 1.85, .9, 1.1, im_toile(8, 320, 384, 'champ'), NOIR(), 'd'); [suspension(x, y, 1.95, 36, 'Pendant Light/1', 'FFC890') for x in (-1.7, .1, 1.75) for y in (1.2, 2.8, 4.2)]; encastres(D=D, ny=2, W=10)
@piece(2)
def pizzeria():
    D = 5.6; coque(D, ('Tiles066', 1.2, 'FFFFFF', .5), 'F0E6D2', gauche=('Bricks086', 1.9, 'E8D8C8'), fond_=('Tiles011', 1.1, 'FFFFFF', .15)); nap = _nappe('nve', image_np('vichyv', _vichy((40, 104, 62))))
    pose('Commercial Pizza Oven/4', -1.5, 4.9, .55, 0, l=1.7); comptoir(-1.5, 4.95, 1.9, ('x', 1) and mat('briq', 'B0684C', .9, tex='Bricks086', t=1.9), MARBRE(), .58, .9); lampe(-1.5, 4.2, 1.25, 40, 'FF8A3C'); comptoir(1.1, 4.5, 2.4, mat(None, '2F5E46', .4), MARBRE(), 1.0); pose('Refrigerated Display Case/5', 1.2, 5.25, 0, 0, h=2.0); pose('Cash Register/8', 1.8, 4.5, 1.0, 180)
    for x, y in ((-1.75, .95), (-1.75, 2.4), (0, 1.3), (0, 2.9), (1.75, .95), (1.75, 2.4)): table_mise(x, y, 'Dining Table/10', 'Dining Chair/8', 2, nap); objet(_pizza(), x, y - .05, .76, R.uniform(0, 6))
    panneau(-.2, D - .02, 2.45, 1.0, 1.0, ['#Pizze', 'Margherita', 'Regina', 'Quattro formaggi', 'Diavola', 'Calzone'], t=54); [suspension(x, y, 2.1, 38, 'Pendant Light/4', 'FFCB90') for x, y in ((-1.7, 1.5), (0, 2.1), (1.7, 1.5), (.5, 4.3), (1.6, 4.3))]; encastres(D=D, ny=2, W=12); [tube([(-2.4, y, 2.75), (2.4, y, 2.75 - .1)], .004, NOIR()) for y in (1.5, 3)]
def _pizza():
    return forme('pizza', lambda: fond([tour([(0, .006), (.125, .006), (.13, .018), (.145, .02), (.15, .008), (.148, 0), (0, 0)], mat(None, 'C98A48', .8), 24), tour([(0, .0085), (.125, .0085)], mat(None, 'D8552C', .6, tex='Rock054', t=.1), 24)]))
@piece(2)
def bar():
    D = 6.; coque(D, ('WoodFloor051', 2.2, '8A6A50'), '2F3A38', gauche=('Bricks086', 1.9, 'B89A8A'), fond_='1F2624', plafond='24282A', plinthe='1A1A1C', jour=45); _bar_fond(D, 4.4, 0, NOIR()); comptoir(0, 4.5, 4.2, mat(None, '3A2A22', .4, tex='Wood066', t=1.2), CHF(), 1.1, .65, bande='FFB060'); pose('Beer Tap/2', -.8, 4.45, 1.1, 180); pose('Beer Tap/2', .9, 4.45, 1.1, 180)
    for k in range(7): pose('Swivel Bar Stool/10' if k % 2 else 'Swivel Bar Stool/5', -1.9 + k * .62, 3.85, 0, R.uniform(-30, 30), h=.98 if k % 2 else .78)
    for x, y in ((-1.8, .95), (-1.8, 2.5), (0, 1.5), (1.8, .95), (1.8, 2.5)): table_mise(x, y, 'Bistro Table/6', 'Dining Chair/3', 4 if x == 0 else 2, couvert=False); [objet(forme('pinte', lambda: tour([(0, 0), (.03, 0), (.04, .14), (.04, .145), (0, .143)], mat('biere', 'E8A530', .1, emet=.15), 16)), x + a, y + .05, .75) for a in (-.1, .14)]
    [suspension(x, y, 2.15, 30, 'Pendant Light/1', 'FFA860') for x, y in ((-1.8, 1.7), (0, 1.5), (1.8, 1.7), (-1.5, 4.4), (-.5, 4.4), (.5, 4.4), (1.5, 4.4))]; tableau(-2.49, 1.8, 1.9, 1.2, .8, im_toile(3, 420, 280, 'lignes'), NOIR(), 'g'); tableau(2.49, 1.6, 1.9, .7, 1., im_toile(6, 270, 384, 'taches'), LAITON(), 'd'); tableau(2.49, 2.9, 1.9, .7, 1., im_toile(10, 270, 384, 'taches'), LAITON(), 'd'); lampe(0, 5.2, 2.9, 30, 'FF9A50', l=(3, .2), vise=(0, 5.8, 1))
@piece(3)
def banque():
    coque(5.4, ('Tiles009', 2.4, 'FFFFFF', .25), 'F2F2F0', fond_='DCE2E6', plafond='F7F7F7'); pose('Hotel Front Desk/2', .5, 4.2, 0, 0, l=2.4); pose('Computer Monitor/2', .3, 4.2, 1.1, 180, l=.45)
    with ici(-2.49, 2.2, 90): boite(-1.3, 1.3, -.25, 0, 0, 2.6, mat(None, '4A5A66', .4)); [pose('ATM Machine/1', x, -.45, 0, h=1.7) for x in (-.7, .45)]
    for x, y in ((1.75, 1.3), (1.75, 2.9)): pose('Computer Desk/2', x, y, 0, 90, l=1.3); pose('Ergonomic Office Chair/1', x + .45, y, 0, -90, h=1.0) if x < 1.9 else None; pose('Accent Chair/1', x - .75, y - .3, 0, 90, h=.8); pose('Accent Chair/1', x - .75, y + .35, 0, 90, h=.8); pose('Computer Monitor/7', x, y + .3, .75, 90, l=.5)
    pose('Sofa/10', -.4, 2.0, 0, 200, l=1.7); pose('Coffee Table/2', -.3, 1.2, 0, l=.8); objet(plante(4, 1.8, (.5, .12)), -.9, 4.9, 0, c='EDEBE6'); objet(plante(1, 1.4, (.4, .1)), 2.1, 4.9, 0, c='EDEBE6'); [tableau(2.49, y, 1.8, .7, 1., im_toile(12 + int(y), 270, 384, 'champ'), mat('blancl', 'F6F6F6', .25), 'd') for y in (1.3, 2.9)]; paves_led(D=5.4, W=30)
@piece(3)
def agence_immo():
    coque(5., ('WoodFloor041', 2, 'EADFCB'), 'F3F0EA', fond_='C8D2D0', plafond='F7F6F3')
    for x, y in ((-1.3, 1.9), (1.3, 1.9), (0, 3.7)): pose('Computer Desk/4', x, y, 0, 0, l=1.4); pose('Ergonomic Office Chair/4', x, y + .65, 0, 180 * 0, h=.95); pose('Accent Chair/1', x - .35, y - .65, 0, 180, h=.8); pose('Accent Chair/1', x + .35, y - .65, 0, 180, h=.8); pose('Computer Monitor/2', x + .35, y, .75, 200, l=.5); boites('douces', (.1, .2), (.02, .04), 1, .2)(x - .5, x, .0, .75, .1) if 0 else None; suspension(x, y, 2.0, 30, 'Pendant Light/1')
    with ici(-1.2, 5.): etagere(1.9, 2.1, .32, 5, mat('blancl', 'F6F6F6', .25), [boites('sombres', (.06, .08), (.24, .28), 8, .2), livres('douces')])
    pose('Photocopier/1', 1.0, 4.6, 0, 0, h=1.05); objet(plante(2, 1.8, (.45, .12)), 2.05, 4.5, 0, c='EDEBE6'); [tableau(s * 2.49, y, 1.75, .8, .56, im_toile(30 + int(y * 2) + s, 384, 270, 'paysage'), mat('blancl', 'F6F6F6', .25), 'g' if s < 0 else 'd') for s in (-1, 1) for y in (1.1, 2.3, 3.5)]; encastres(D=5., ny=3, W=22)
@piece(0)
def superette():
    coque(6., ('Tiles043', 1.6, 'F0F0EC', .35), 'F2F2EE', plafond='F6F6F4'); bx = boites('vives', (.07, .16), (.1, .26), 6, .16)
    for s in (-1, 1):
        for y in (1.3, 3.3, 5.1):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.8, 2.1, .4, 5, mat('blancl', 'F6F6F6', .25), [bx, bouteilles((1, 2), 'C8372D 2B6CA3 E9E4D8 3E8E5A'.split(), .1), bx, bocaux('C8372D E0A526 3E8E5A 8C2F2B'.split())]) if s < 0 or y > 2 else None
    with ici(0, 6.): etagere(4.4, 2.1, .4, 5, mat('blancl', 'F6F6F6', .25), [bx, bouteilles((0, 1, 2)), bouteilles((0, 1)), bx], lum='F4F8FF')
    for y in (2.6, 4.2):
        for s in (-1, 1):
            with ici(-.35, y, 0 if s > 0 else 180): etagere(2.2, 1.5, .4, 4, mat('blancl', 'F6F6F6', .25), [bx, bocaux('C8372D E0A526 3E8E5A E9E4D8'.split()), bx])
    comptoir(1.9, 1.3, 1.1, mat(None, '3E8E5A', .4), INOX(), .95, .6, 90); pose('Cash Register/8', 1.9, 1.3, .95, -90)
    for k in range(4):
        pose('Plastic Crate/1', -1.75 + k * .62, .85, .45, l=.56); c = [FR('apple_redDelicous_a01'), FR('orange_f01' if 0 else 'lemon_a00'), FR('tomato_b01'), FR('apple_grannySmith_a01')][k]; [pose(c, -1.97 + k * .62 + i * .085, .72 + j * .085, .62, R.uniform(0, 360), l=.08) for i in range(6) for j in range(4)]; boite(-2.05 + k * .62, -1.45 + k * .62, .65, 1.05, 0, .45, mat(None, '3E8E5A', .5))
    paves_led(D=6., W=36, c='F6F8FF')
@piece(0)
def primeur():
    coque(4.6, ('Concrete034', 2, 'CFCAC0'), 'E9E6D8', fond_=('Bricks059', 1.7, 'EEE9DE')); fr = [FR(k) for k in ('apple_redDelicous_a01', 'apple_grannySmith_a01', 'lemon_a00', 'orange_a01', 'tomato_a01', 'pear_b01', 'peach_a01', 'bellPepper_a01', 'eggplant_a01', 'zucchini_a01', 'potato_a01', 'onion_a01', 'kiwi_a00', 'lime_a01', 'cucumber_a01', 'freshCarrot_a02', 'broccoli_b01', 'garlic_bulb_a01', 'bocChoy_a01', 'banana_bunch_a01', 'grape_a01')]; bois = mat('cagette', 'D9B98A', .8, tex='Wood066', t=.8)
    def cagette(x, y, z, k, pen=.25):
        with ici(x, y, 0, z):
            for a in ((-.26, .26, -.17, -.158), (-.26, .26, .158, .17), (-.26, -.248, -.17, .17), (.248, .26, -.17, .17)): boite(*a, .02, .13, bois)
            boite(-.26, .26, -.17, .17, .0, .02, bois); l = min(.2, max(.06, max(modele(fr[k])['dim'][:2]))); l = {19: .2, 20: .2, 18: .18, 16: .14, 8: .19, 9: .2, 14: .2}.get(k, .078); nx, ny = max(1, int(.5 / l)), max(1, int(.3 / (l * .8)))
            for c in range(2): [pose(fr[k], -.24 + (i + .5) * .48 / nx + R.uniform(-.01, .01), -.15 + (j + .5) * .3 / ny, .03 + c * l * .55, R.uniform(0, 360), l=l) for i in range(nx) for j in range(ny)]
    for r, (y, z) in enumerate(((.9, .35), (1.28, .55), (1.66, .75), (2.04, .95))):
        boite(-2.45, .9, y - .19, y + .19, 0, z, mat(None, '2F5E3C', .6)); [cagette(-2.17 + k * .55, y, z, (k * 3 + r * 5) % 21) for k in range(6)]
    for r, (z) in enumerate((.35, .75, 1.15)):
        with ici(2.25, 1.6, -90): [cagette(-.8 + k * .55, -.0 + .0 * r, z + .0, (k * 5 + r * 3 + 2) % 21) for k in range(4)]; boite(-1.1, 1.1, -.2, .2, z - .03, z, bois)
    comptoir(.9, 3.6, 2.0, mat(None, '2F5E3C', .6), CH()); pose('Kitchen Scale/2', .5, 3.6, .95, 180); pose('Cash Register/8', 1.3, 3.6, .95, 180)
    with ici(-.8, 4.6): etagere(3.2, 2.3, .32, 5, CH(), [bocaux(), bouteilles((2, 1)), bocaux(), boites('douces')], lum='FFE4BE')
    [suspension(x, y, 2.25, 40, 'Pendant Light/4', 'FFE2B8') for x, y in ((-1.8, 1.3), (-.6, 1.3), (.6, 1.5), (1.6, 2.0), (.8, 3.5))]; panneau(1.6, 4.58, 2.3, 1.3, .8, ['#Fruits et légumes', 'de la vallée du Rhône'], t=52); encastres(D=4.6, ny=2, W=18)
@piece(3)
def tabac():
    coque(4.8, ('Tiles012', 1.3, 'E8E4DC', .35), 'E8E2D4', fond_='7A2A22'); pq = boites('vives', (.055, .057), (.085, .088), 5, .03); mag = lambda x0, x1, p, z, h: [objet(petit(.21, .01, .28, OBJ(.35), .001), x0 + .12 + k * .225, -p + .1, z, c=pris('vives'), rx=-.2) for k in range(int((x1 - x0) / .225))]
    with ici(-.3, 4.8): etagere(3.6, 2.6, .2, 11, CHF(), pq, lum='FFF0DC', z0=.9)
    comptoir(-.3, 3.7, 3.4, CHF(), CH(), 1.05); pose('Cash Register/8', .4, 3.7, 1.05, 180); boites('vives', (.1, .2), (.1, .2), 2, .2)(-1.8, -.6, .0, 1.05, .3)
    for s in (-1, 1):
        with ici(s * 2.49, 1.7, 90 if s < 0 else -90): etagere(2.6, 2.1, .32, 6, CHF(), mag, lum='FFF0DC')
    pose('Rotating Display Stand/4', 1.2, 1.4, 0, h=1.6); [mag(0, 0, 0, 0, 0)] if 0 else None; pose('Refrigerated Display Case/1', 1.95, 4.1, 0, 0, h=2.0); paves_led(D=4.8, W=26, c='FFF4E4'); encastres(D=4.8, ny=2, W=12)
@piece(3)
def antiquaire():
    coque(5.6, ('WoodFloor051', 2.2, '9A7450'), '6B3A36', plafond='E4DCCB'); moulure(5.6, c='C9B27A'); 
    pose('Grandfather Clock/6', -2.2, 2.2, 0, 90, h=2.15); pose('Grandfather Clock/1', 1.9, 5.3, 0, 0, h=2.05); pose('Sideboard Buffet/7', -.4, 5.25, 0, 0, l=1.8); pose('Wall Mirror/8', -.4, 5.58, 1.3, 0, h=1.3); pose('Mantel Clock/1', -.4, 5.2, 1.0, 0, l=.35); pose('Candle Holder/1', -1.0, 5.2, 1.0, h=.3); pose('Candle Holder/1', .2, 5.2, 1.0, h=.3); pose('China Cabinet/5', -2.2, 3.8, 0, 90, h=1.7); pose('Console Table/7', 2.2, 1.4, 0, -90, l=1.0); pose('Vase/7', 2.2, 1.4, .8, h=.42); pose('Globe/5', 1.4, 4.4, 0, h=1.0); pose('Desk with Drawers/10', .2, 3.6, 0, 0, l=1.2); pose("Banker's Desk Lamp/1", .1, 3.6, .8, h=.35); lampe(.1, 3.45, 1.05, 10); pose('Armchair/8', -1.1, 1.5, 0, 200, h=1.0); pose('Armchair/2', 1.2, 2.4, 0, 150, h=1.1); pose('Chess Set/1', 0, 1.35, .5, l=.4); pose('Side Table/2', 0, 1.35, 0, h=.5); pose('Upright Piano/2', 2.1, 3.3, 0, -90, l=1.4); pose('Vintage Radio/1', -.9, 3.0, .5, l=.4); pose('Side Table/2', -.9, 3.0, 0, h=.5); pose('Abstract Sculpture/6', 2.15, 3.3, 1.2, h=.4); pose('Record Player/1', .6, 3.6, .8, l=.36); pose('Jewelry Box/1', -.2, 3.55, .8, l=.2)
    g = np.random.default_rng(4); [tableau(s * 2.49, y, z, l, h, im_toile(40 + k, int(300 * l / h), 300, 'paysage' if k % 2 else 'taches'), LAITON(), 'g' if s < 0 else 'd', marge=.06) for k, (s, y, z, l, h) in enumerate(((-1, .9, 2.0, .7, .5), (-1, 1.3, 1.35, .4, .5), (-1, 3.0, 2.4, .6, .45), (1, 1.0, 2.2, .5, .7), (1, 2.0, 2.0, .8, .6), (1, 3.3, 2.3, .6, .45), (1, 4.4, 2.0, .5, .7)))]
    pose('Chandelier/1', 0, 2.2, 2.2, h=.95); lampe(0, 2.2, 2.4, 90, 'FFC890'); encastres(D=5.6, ny=2, W=18); boite(-1.6, 1.6, 1.0, 3.2, 0, .012, mat(None, '8C3A34', .95, tex='Carpet014', t=1.))
@piece(3)
def galerie():
    coque(6., ('Concrete034', 2.4, 'C4C1BC'), 'F8F8F6', plafond='F4F4F2', plinthe=None); g = [(-1, 1.2, 1.3, 1.3, 'champ'), (-1, 3.1, 1.6, 1.2, 'taches'), (-1, 4.8, .9, 1.2, 'lignes'), (1, 1.5, 1.7, 1.2, 'champ'), (1, 3.6, 1.2, 1.5, 'taches')]
    for k, (s, y, l, h, t) in enumerate(g): tableau(s * 2.49, y, 1.6, l, h, im_toile(60 + k, int(384 * l / h), 384, t), NOIR() if k % 2 else mat('blancl', 'F6F6F6', .25), 'g' if s < 0 else 'd', marge=.02)
    tableau(-.9, 5.99, 1.65, 1.9, 1.5, im_toile(70, 486, 384, 'champ'), None); tableau(1.4, 5.99, 1.65, 1.1, 1.5, im_toile(71, 280, 384, 'lignes'), NOIR(), marge=.02); [(boite(x - .2, x + .2, y - .2, y + .2, 0, 1.0, mat('blancl', 'F6F6F6', .25)), pose(c, x, y, 1.0, 20, h=h)) for x, y, c, h in ((-.7, 1.8, 'Abstract Sculpture/1', .55), (.7, 3.2, 'Abstract Sculpture/3', .5), (-.4, 4.4, 'Abstract Sculpture/9', .32))]; pose('Park Bench/1', .3, 2.3, 0, 90, l=1.4) if 0 else boite(-.05, .35, 1.9, 3.1, .4, .46, CH()); rail_spots(-1.1, .5, 5.6, 5, 95, (-1.2, .1)); rail_spots(1.1, .5, 5.6, 5, 95, (1.2, .1)); encastres(D=6., ny=2, W=14)
@piece(1)
def deco():
    coque(5.6, ('WoodFloor041', 2, 'E8D9C0'), 'ECE7DC', fond_='A9B8A8', gauche='D9B9A0'); ob = series(['Vase/1', 'Vase/2', 'Vase/3', 'Vase/5', 'Vase/7', 'Vase/8', 'Decorative Bowl/1', 'Decorative Bowl/2', 'Candle Holder/1', 'Abstract Sculpture/3', 'Teapot/1', 'Teapot/2', 'Table Lamp/5', 'Storage Basket/3'], .28, h=.24); tas = series(['Coffee Mug/1', 'Teacup with Saucer/1', 'Decorative Bowl/2', 's:decor_candle_a01', 's:decor_candle_b01'], .15, h=.1)
    for s in (-1, 1):
        for y in (1.2, 3.1):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, 2.3, .34, 5, CH(), [ob, tas, ob, livres('douces'), ob], lum='FFE4BE')
    with ici(-.4, 5.6): etagere(3.4, 2.3, .34, 5, CH(), [series(['Storage Basket/1', 'Storage Basket/2'], .42, h=.28), ob, tas, ob, ob], lum='FFE4BE')
    pose('Sofa/3', 0, 3.6, 0, 180, l=1.9); pose('Coffee Table/1', 0, 2.4, 0, l=1.1); pose('Vase/5', .1, 2.4, .42, h=.3); objet(bouquet(1, .4), .1, 2.4, .6, c='F4C7D2'); pose('Dining Table/2', -.3, 1.2, 0, l=1.0); tas(-.7, .1, 2 * -.0 + .1, .0, .1) if 0 else [pose(R.choice(['Coffee Mug/1', 'Vase/1', 'Vase/3', 'Teapot/1']), -.3 + .3 * math.cos(a), 1.2 + .3 * math.sin(a), .75, h=.16) for a in range(6)]; pose('Floor Lamp/3', 1.3, 3.9, 0, h=1.6); lampe(1.3, 3.9, 1.5, 24); objet(plante(0, 1.6, (.45, .13)), 1.6, 1.3, 0, c='B8562F'); [suspension(x, y, 2.3, 30, c) for x, y, c in ((-1., 2.0, 'Pendant Light/7'), (.0, 1.5, 'Pendant Light/10'), (1.0, 2.6, 'Pendant Light/2'), (-.4, 4.3, 'Pendant Light/7'))]; encastres(D=5.6, ny=2, W=16)
@piece(1)
def caviste():
    coque(5.4, ('Tiles066', 1.2, 'E8D8C8', .5), ('Bricks083', 2.4, 'EAD8B0'), plafond='D8CBB0'); m = CHF()
    for s in (-1, 1):
        for y in (1.2, 3.1):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, 2.5, .3, 6, m, bouteilles((0, 1, 2)), lum='FFD090')
    with ici(-.3, 5.4): etagere(3.4, 2.6, .3, 6, m, [bouteilles((0, 1)), bouteilles((0, 2)), bouteilles((3, 1)), bouteilles((0, 1, 2))], lum='FFD090')
    for x, y in ((-.5, 1.6), (.6, 2.9)): boite(x - .4, x + .4, y - .3, y + .3, 0, .6, mat('caisse', 'C9A070', .7, tex='Wood066', t=.8)); [objet(bouteille(R.randint(0, 2)), x - .3 + i * .12, y - .2 + j * .13, .6, c=pris(['F0E8D4', '7A1F24', 'E4D5B0'])) for i in range(6) for j in range(4)]
    objet(forme('tonneau', lambda: fond([tour([(0, 0), (.25, 0), (.30, .2), (.32, .45), (.30, .7), (.25, .9), (0, .9)], m, 28)] + [tour([(r, z), (r, z + .05)], NOIR(), 28) for r, z in ((.277, .1), (.31, .25), (.31, .6), (.277, .75))])), 1.2, 1.2, 0); [objet(bouteille(0), 1.1, 1.2, .9, c='F0E8D4'), pose('Wine Glass/2', 1.3, 1.1, .9, h=.2)]; comptoir(1.5, 4.4, 1.4, m, CH()); pose('Cash Register/1', 1.6, 4.4, .95, 180); [suspension(x, y, 2.2, 38, 'Pendant Light/1', 'FFC080') for x, y in ((-.5, 1.6), (.6, 2.9), (1.4, 4.3), (-1.2, 3.8))]; encastres(D=5.4, ny=2, W=12, c='FFD9A8')
@piece(2)
def rapide():
    D = 5.; coque(D, ('Tiles043', 1.6, 'DAD6CE', .35), 'F2EEE6', fond_=('Tiles032', 1.1, 'FFFFFF', .15), gauche='E8A530', plafond='3A3C3E'); comptoir(0, 3.4, 4.2, mat(None, 'E9E2D2', .4), INOX(), 1.05, .7, bande='FFD9A0'); pose('Cash Register/8', 1.6, 3.4, 1.05, 180); vitrine_froide(-.6, 3.35, 2.2, [viennoiserie(['s:food_prepared_waffle_a01', 's:food_prepared_cupcake_a01', 's:food_prepared_cake_f01'], .15, .15, 4, L=.12), viennoiserie(['s:food_prepared_baguette_d01', 's:food_prepared_croissant_b01'], .2, .16, 3, L=.17)], m=INOX(), h=1.38, p=.6)
    for k in range(4): panneau(-1.65 + k * 1.1, 3.55, 2.62, 1.02, .62, [['#Menus', 'galette', 'assiette', 'barquette'], ['#Chauds', 'poulet', 'bœuf', 'falafel'], ['#Sauces', 'blanche', 'harissa', 'curry'], ['#Boissons', 'thé', 'citronnade', 'café']][k], fond='F2EAD8', encre='3A2A20', t=74); 
    boite(-2.2, 2.2, 3.6, 3.62, 2.28, 2.96, NOIR()); comptoir(0, 4.65, 4.6, INOX(), INOX(), .92, .55); pose('Commercial Refrigerator/5', 1.7, 4.7, 0, 0, h=2.) if 0 else pose('Refrigerated Display Case/2', -1.9, 4.65, .0, 0, h=1.95)
    for x, y in ((-1.8, .95), (-1.8, 2.2), (1.8, .95), (1.8, 2.2)): table_mise(x, y, 'Bistro Table/2', 'Dining Chair/10', 2, couvert=False, bougie=False)
    [suspension(x, 1.5, 2.2, 34, 'Pendant Light/4') for x in (-1.7, 0, 1.7)]; paves_led(D=D, W=20, nx=3, ny=1); lampe(0, 4.4, 2.8, 60, 'F6F8FF', l=(4, .3), vise=(0, 4.6, 0))
@piece(2)
def asiatique():
    D = 5.6; coque(D, ('Concrete034', 2.2, '8A8680'), 'EDE4D2', gauche=mat('lattes', 'B98A5A', .5, tex='Wood066', t=.8), fond_='2A2A2C', plafond='2E2E30', plinthe='2A2A2C'); 
    for y in np.arange(.3, D, .16): boite(-2.49, -2.45, y, y + .05, 0, 3.2, CH())
    comptoir(-.3, 4.3, 3.8, CHF(), CH(), 1.05, .6, bande='FFC98A'); [pose('Swivel Bar Stool/4', -1.9 + k * .65, 3.7, 0, 0, h=.72) for k in range(6)]; _bar_fond(D, 3.4, -.3, NOIR())
    for x, y in ((-1.6, 1.0), (-1.6, 2.4), (.1, 1.4), (1.7, 1.0), (1.7, 2.4)): table_mise(x, y, 'Dining Table/1' if 0 else 'Dining Table/10', 'Stacking Banquet Chair/5', 2, None, couvert=False); pose('Decorative Bowl/2', x, y - .18, .75, l=.18); pose('Decorative Bowl/2', x, y + .2, .75, l=.18)
    lant = lambda c: forme(('lant', c), lambda: tour([(.05, 0), (.13, .04), (.17, .12), (.17, .2), (.13, .28), (.05, .32)], mat('lant' + c, c, .8, emet=2.2), 20)); [(objet(lant('D8402C' if k % 2 else 'F4E2C0'), x, y, 2.25), lampe(x, y, 2.35, 26, 'FFB070')) for k, (x, y) in enumerate(((-1.6, 1.6), (-.6, 1.6), (.5, 1.6), (1.6, 1.6), (-1.4, 4.2), (-.3, 4.2), (.8, 4.2)))]; panneau(1.9, D - .02, 1.95, .8, 1.2, ['#Carte', 'nouilles', 'riz', 'raviolis', 'bouillon', 'thé vert'], fond='F2EAD8', encre='7A1A1A', t=58); objet(plante(1, 1.6, (.45, .08)), 2.1, 4.6, 0, c='3A3A3C'); encastres(D=D, ny=2, W=10)
@piece(0)
def chocolatier():
    coque(5., ('Marble001', 2, 'EDE6DC', .15), 'EDE2D0', fond_='4A2C22', plafond='F4EEE2'); moulure(5., c='E8D9B8'); ch = viennoiserie(CHOC, .1, .1, 1, h=.13, rot=(-20, 20)); tr = lambda x0, x1, p, z, h: [objet(petit(.028, .028, .018, OBJ(.35), .006), x0 + .03 + i * .042, -p + .04 + j * .042, z, c=pris(['3A1E12', '5A3018', '2A140C', 'E8D2A8', '7A4A26', 'B8326A'])) for i in range(int((x1 - x0) / .042)) for j in range(min(9, int(p / .042) - 1))]
    vitrine_froide(-.4, 2.7, 3.6, [viennoiserie(GAT, .14, .15, 4, h=.075), tr], m=mat(None, '4A2C22', .3), n=2); comptoir(1.95, 2.7, .95, mat(None, '4A2C22', .3), MARBRE()); pose('Cash Register/1', 1.95, 2.7, .95, 180); pose('Cake Stand/5', -1.5, 2.7, 1.3, l=.3); pose('Cake Stand/7', .5, 2.7, 1.3, l=.3)
    for s in (-1, 1):
        with ici(s * 2.49, 1.3, 90 if s < 0 else -90): etagere(1.7, 2.2, .28, 6, CHF(), [ch, boites(['C49A4A', '4A2C22', 'E8D9C0', '8C2F2B'], (.12, .2), (.05, .09), 3, .16), ch, bocaux(['F2C6D2', 'E8743C', 'F4ECD8', '8C2F2B', 'C8372D'])], lum='FFE0B0')
    with ici(0, 5.): etagere(4.4, 2.5, .3, 6, CHF(), [boites(['C49A4A', '4A2C22', 'E8D9C0', '8C2F2B'], (.12, .2), (.05, .12), 4, .18), ch, bocaux(['F2C6D2', 'E8743C', 'F4ECD8', '8C2F2B', 'C8372D']), ch], lum='FFE0B0')
    pose('Chandelier/1', 0, 1.8, 2.3, h=.85); lampe(0, 1.8, 2.45, 50); [suspension(x, 2.6, 2.2, 28, 'Pendant Light/2') for x in (-1.5, -.4, .7)]; encastres(D=5., ny=2, W=16)
@piece(1)
def cosmetique():
    coque(5.4, ('Marble001', 2.2, 'F6F3F0', .12), 'F6EFEC', fond_='E9C9C2', plafond='FAF8F6'); fl = lambda x0, x1, p, z, h: [objet(petit(R.choice((.035, .045, .055)), .035, R.choice((.07, .09, .12, .15)), OBJ(.12, vernis=.8), .006), x0 + .04 + k * .072, -p + .05 + j * .06, z, c=pris(['F2D6CE', 'E8A89A', 'F6F2EC', 'C9A24A', 'B8C8C0', '3A2A30', 'D9B8D0'])) for k in range(int((x1 - x0) / .072)) for j in range(2)]
    for s in (-1, 1):
        for y in (1.2, 3.1):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, 2.3, .26, 7, mat('blancl', 'F6F6F6', .25), fl, lum='FFF4EA', z0=.45)
    with ici(0, 5.4): etagere(4.2, 2.4, .26, 7, mat('blancl', 'F6F6F6', .25), fl, lum='FFF4EA', z0=.45)
    for x, y in ((-.6, 1.7), (.7, 3.0)): boite(x - .5, x + .5, y - .35, y + .35, 0, .85, mat(None, 'F4E4DE', .3), .02); [fl(x - .45, x + .45, .3, .85, .3)] if 0 else None
    for x, y in ((-.6, 1.7), (.7, 3.0)):
        with ici(x, y): fl(-.42, .42, .2, .85, .3); fl(-.42, .42, -.1, .85, .3)
    comptoir(1.2, 4.4, 1.4, mat(None, 'E9C9C2', .3), MARBRE()); pose('Cash Register/10', 1.2, 4.4, .95, 180); pose('Wall Mirror/1', -1.4, 5.1, 1.2, 0, h=.7); encastres(D=5.4, ny=4, nx=3, W=16); pose('Pendant Light/10', 0, 2.4, 2.1, h=1.1); lampe(0, 2.4, 2.3, 40)
@piece(3)
def vide_():
    coque(5.4, ('Concrete034', 2.4, 'B5B0A8'), 'DAD6CC', plafond='DEDCD6', jour=150, plinthe=None); boite(-1.9, -1.1, 3.8, 4.4, 0, .5, mat('carton', 'B98F5E', .85, tex='Cardboard004', t=.8)); boite(-1.7, -1.2, 3.9, 4.3, .5, .85, mat('carton', 'B98F5E', .85, tex='Cardboard004', t=.8)); boite(1.2, 1.25, 4.4, 5.3, 0, 2.2, mat(None, 'D8C8A8', .8)); cyl(.6, 4.6, 0, .22, .13, mat(None, 'E8E6E2', .4), 20); porte_fond(1.7, 5.4, 'CFCBC2'); [tube([(x, y, 3.2), (x, y, 2.7)], .004, NOIR()) for x, y in ((0, 2.5),)]; lampe(0, 2.5, 2.65, 12)
@piece(3)
def allee():
    """allée d'immeuble / traboule : couloir voûté de pierre, boîtes aux lettres, cour claire au fond"""
    D = 6.4; pi = mat('voute', 'D9C29A', .9, tex='Bricks083', t=2.4); en = mat('chaux', 'E3D3B4', .92, tex='PaintedPlaster017', t=2.4); dl = mat('dalle', 'BDB3A2', .7, tex='PavingStones128', t=2.)
    boite(-2.6, 2.6, -.2, D + 3, -.1, 0, dl); n = 24; 
    for (y0, y1, m) in ((-.2, D, en),):
        V, F = [], []; prof = [(-1.25, 0), (-1.25, 1.75)] + [(-1.25 * math.cos(q), 1.75 + 1.1 * math.sin(q)) for q in np.linspace(0, math.pi, n)][1:-1] + [(1.25, 1.75), (1.25, 0)]; q = len(prof); V = [(x, y0, z) for x, z in prof] + [(x, y1, z) for x, z in prof]; F = [(i, i + q, i + q + 1, i + 1) for i in range(q - 1)]; objet(maillage('vo', V, F, m, lisse=False))
    for y in (.1, 2.2, 4.3, 6.3):
        V, F = [], []; a, b = [], []; prof = [(-1.25, 0), (-1.25, 1.75)] + [(-1.25 * math.cos(q), 1.75 + 1.1 * math.sin(q)) for q in np.linspace(0, math.pi, n)][1:-1] + [(1.25, 1.75), (1.25, 0)]; e = lambda k: [(x * k, z * (1 if z == 0 else k) ) for x, z in prof]; inn = e(.9); q = len(prof)
        V = [(x, y - .12, z) for x, z in inn] + [(x, y + .12, z) for x, z in inn] + [(x * 1.02, y - .12, z) for x, z in prof] + [(x * 1.02, y + .12, z) for x, z in prof]; F = [(i, i + 1, i + q + 1, i + q) for i in range(q - 1)] + [(i, i + 2 * q, i + 2 * q + 1, i + 1) for i in range(q - 1)] + [(i + q, i + q + 1, i + 3 * q + 1, i + 3 * q) for i in range(q - 1)]; objet(maillage('ar', V, F, pi))
    [boite(s * 1.27, s * 2.6, -.2, .0, 0, 3.3, en) if s > 0 else boite(-2.6, -1.27, -.2, .0, 0, 3.3, en) for s in (-1, 1)]; pose('Mailbox Bank/1', 1.12, 1.3, .95, -90, l=.9); pose('Mailbox Bank/1', 1.12, 3.2, .95, -90, l=.9); boite(-1.24, -1.21, 1., 1.5, 1.2, 1.8, CHF()); boite(-1.9, 1.9, D + 2.6, D + 2.7, 0, 3.4, en); objet(plante(1, 1.4, (.4, .12)), -.7, D + 1.6, 0, c='B8562F'); objet(plante(3, 1., (.35, .12)), .8, D + 1.2, 0, c='B8562F'); lampe(0, D + 1.2, 3.1, 900, 'EEF3FF', l=(3, 2), vise=(0, D + 1.2, 0)); [(objet(forme('lanterne', lambda: fond([tour([(.02, .3), (.1, .22), (.1, .0), (.03, -.02)], mat('lum', 'FFD9A0', emet=6), 6), tour([(.0, .36), (.12, .24), (.12, .22)], NOIR(), 6)])), 0, y, 2.35), lampe(0, y, 2.4, 30, 'FFC27A')) for y in (1.2, 3.3, 5.3)]; lampe(0, -.4, 1.7, 40, 'DCE8FF', l=(2.4, 2.6), vise=(0, 5, 1))
@piece(3)
def hotel():
    D = 6.; coque(D, ('Marble001', 2.4, 'E4DACB', .15), 'E9DFCE', fond_=('Wood066', 1.4, 'D0B090'), plafond='F6F2EA'); moulure(D); pose('Hotel Front Desk/10', 0, 4.7, 0, 0, l=2.6); pose('Computer Monitor/2', .5, 4.8, 1.05, 180, l=.4); [pose('Table Lamp/2', s * 1.1, 4.7, 1.05, h=.5) for s in (-1, 1)]; [lampe(s * 1.1, 4.6, 1.5, 16) for s in (-1, 1)]; pose('Sofa/6', -1.9, 2.4, 0, 90, l=1.9); pose('Armchair/2', -.2, 1.7, 0, 130, h=1.05); pose('Armchair/2', -.3, 3.2, 0, 60, h=1.05); pose('Coffee Table/2', -.95, 2.4, 0, l=.8); pose('Vase/3', -.95, 2.4, .42, h=.22); objet(plante(0, 2., (.5, .15)), 2.05, 5.3, 0, c='EDEBE6'); objet(plante(4, 1.8, (.5, .13)), 2.0, 1.0, 0, c='EDEBE6'); pose('Console Table/2', 2.2, 2.9, 0, -90, l=1.3); pose('Wall Mirror/1', 2.47, 2.9, 1.2, -90, h=.95); pose('Vase/8', 2.2, 2.6, .8, h=.4); pose('Chandelier/2', 0, 2.4, 2.1, h=1.); lampe(0, 2.4, 2.3, 100, 'FFCB90'); boite(-2.0, .3, 1.3, 3.6, 0, .012, mat(None, '6B3A36', .95, tex='Carpet014', t=1.)); tableau(-2.49, 2.4, 1.9, 1.3, .8, im_toile(5, 420, 270, 'paysage'), LAITON(), 'g', marge=.06); encastres(D=D, ny=3, W=20); pose('Hard-Shell Suitcase/1', 1.5, 4.1, 0, 20, h=.95)
@piece(3)
def bureau():
    D = 6.; coque(D, ('Carpet014', 1.4, '9AA0A4'), 'F0F0EC', fond_='D3DCD8', plafond='F6F6F4'); [pose('Computer Desk/2', x, y, 0, r, l=1.4) for x, y, r in ((-1.5, 1.6, 0), (1.5, 1.6, 0), (-1.5, 3.4, 0), (1.5, 3.4, 0))]; [(pose('Ergonomic Office Chair/4', x, y + .6, 0, 0, h=.95), pose('Computer Monitor/7', x + .2, y, .75, 180, l=.55), pose('Laptop/1', x - .3, y, .75, 180, l=.32)) for x, y in ((-1.5, 1.6), (1.5, 1.6), (-1.5, 3.4), (1.5, 3.4))]
    with ici(-1., D): etagere(2.6, 2.1, .36, 5, mat('blancl', 'F6F6F6', .25), [boites('sombres', (.06, .08), (.26, .3), 8, .22), livres('douces'), boites('douces', (.06, .08), (.26, .3), 8, .22)])
    objet(plante(2, 1.9, (.5, .13)), 1.9, 5.2, 0, c='EDEBE6'); objet(plante(0, 1.5, (.45, .12)), 0, 2.4, 0, c='EDEBE6'); pose('Photocopier/1', .9, 5.5, 0, 0, h=1.05); [tableau(s * 2.49, 2.4, 1.8, 1.2, .8, im_toile(80 + s, 420, 280, 'champ'), NOIR(), 'g' if s < 0 else 'd') for s in (-1, 1)]; paves_led(D=D, W=32)
@piece(3)
def musique():
    coque(5.4, ('WoodFloor051', 2, 'C9A27A'), 'E9E2D4', fond_='7A3A30'); gt = ['Acoustic Guitar/1', 'Acoustic Guitar/2', 'Acoustic Guitar/3']
    def pend(k, x, y, z, rot, L=1.02):
        me = modele(k); d = me['dim']; ax = 0 if d[0] > d[1] else 1; s = L / max(d); o = objet(me, x, y, z, math.radians(rot), s); o.rotation_mode = 'XYZ'; M = Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'Z'); o.matrix_world = Matrix.Translation((x, y, z)) @ M @ Matrix.Scale(s, 4)
    [pend(gt[k % 3], -2.36, .6 + k * .52, 2.0, 90) for k in range(9)]; [pend(gt[(k + 1) % 3], -1.7 + k * .5, 5.28, 1.9, 0) for k in range(5)]; [pend('Violin/1' if k % 2 else 'Violin/4', 1.0 + k * .32, 5.3, 2.0, 0, .62) for k in range(5)]
    pose('Upright Piano/1', 2.1, 1.5, 0, -90, l=1.5); pose('Upright Piano/2', 2.1, 3.3, 0, -90, l=1.5); pose('Drum Kit/1', .1, 3.2, 0, 0, l=1.6); pose('Guitar Amplifier/1', -1.0, 1.6, 0, 0, h=.55); pose('Guitar Amplifier/1', -1.0, 2.4, 0, 10, h=.5); pose('Electric Keyboard with Stand/1', .3, 1.4, 0, 0, l=1.2); pose('Saxophone/1', 1.0, 4.9, 1.0, 0, l=.6); comptoir(1.4, 4.7, 1.6, CHF(), CH()); pose('Cash Register/8', 1.8, 4.7, .95, 180); rail_spots(-1.3, .5, 5, 5, 60, (-1, 0)); rail_spots(1.3, .5, 5, 5, 60, (.8, 0)); encastres(D=5.4, ny=2, W=18)
@piece(3)
def jouets():
    coque(5.2, ('WoodFloor041', 2, 'F0E2C8'), 'F6EFD8', fond_='6FB0C8', gauche='F2C76A'); jo = series(['Toy Train Set/1', 'Toy Train Set/8', 'Toy Robot Figure/1', 'Toy Car/1', 'Rocking Horse/1', 'Dollhouse/1', 'Vintage Radio/1'], .3, h=.2, rot=(-30, 30)); bd = lambda x0, x1, p, z, h: [objet(petit(.22, .012, .29, OBJ(.35), .001), x0 + .13 + k * .24, -p + .1, z, c=pris('vives'), rx=-.18) for k in range(int((x1 - x0) / .24))]
    for s in (-1, 1):
        for y in (1.2, 3.1):
            with ici(s * 2.49, y, 90 if s < 0 else -90): etagere(1.7, 2.3, .34, 6, CH(), [boites('vives', (.12, .3), (.12, .24), 3, .2), jo, bd, boites('vives', (.12, .3), (.12, .24), 3, .2), livres('vives')], lum='FFE4BE')
    with ici(-.3, 5.2): etagere(3.6, 2.4, .34, 6, CH(), [boites('vives', (.12, .3), (.12, .24), 3, .2), livres('vives'), jo, bd], lum='FFE4BE')
    pose('Rocking Horse/1', -.6, 1.4, 0, 60, h=.75); pose('Dining Table/1', .4, 2.6, 0, l=1.3); [pose(R.choice(['Toy Train Set/1', 'Toy Robot Figure/1', 'Toy Car/1', 'Toy Train Set/8']), .4 - .45 + i * .3, 2.45 + j * .3, .7, R.uniform(0, 90), h=.16) for i in range(4) for j in range(2)]; comptoir(1.6, 4.2, 1.2, mat(None, 'D9632E', .4), CH()); pose('Cash Register/8', 1.6, 4.2, .95, 180); [suspension(x, y, 2.3, 34, 'Pendant Light/10') for x, y in ((-1.1, 1.6), (.4, 2.5), (1.2, 3.8), (-.8, 3.9))]; encastres(D=5.2, ny=3, W=20)
@piece(3)
def atelier_():
    coque(5., ('Concrete034', 2.2, 'B5ADA0'), 'E2DCCF', fond_=('Bricks059', 1.7, 'DCD4C6')); pose('Industrial Workbench/1', -.6, 3.4, 0, 180, l=2.0); pose('Industrial Workbench/1', 1.8, 2.2, 0, -90, l=1.8); pose('Pegboard Tool Panel/1', -.6, 4.95, 1.3, 0, l=1.5); pose('Pegboard Tool Panel/1', 1.0, 4.95, 1.3, 0, l=1.5)
    with ici(-2.49, 1.5, 90): etagere(2.4, 2.3, .34, 6, CH(), [boites('mode', (.1, .2), (.1, .2), 2, .2), chaussures(), bocaux(), livres()])
    with ici(-1.2, 5.): etagere(1.0, 2.2, .3, 6, CH(), [boites('sombres', (.1, .2), (.1, .2), 2, .2), bocaux()]) if 0 else None
    pose('Bicycle/1', .3, 1.6, 0, 80, h=1.0); pose('Garment Mannequin Torso/4', -1.2, 2.1, 0, 0, h=1.45); pose('Swivel Bar Stool/1', -.4, 2.6, 0, h=.6); [suspension(x, y, 1.95, 42, 'Pendant Light/4') for x, y in ((-.6, 3.2), (.6, 3.2), (1.7, 2.0), (-1.2, 1.5))]; encastres(D=5., ny=2, W=16); sacs('mode')(-1.4, .4, -6.5, .93, .4) if 0 else None; [objet(sac(), -1.2 + k * .4, 3.4, .88, 0, c=pris('mode')) for k in range(3)]

if __name__ == '__main__':
    sys.modules['interieurs'] = sys.modules['__main__']
    noms = [a for a in sys.argv[1:] if not a.startswith('--')]; noms = noms[0].split(',') if noms else [k for k, _ in sorted(P.items(), key=lambda t: t[1][0])]; br = '--brouillon' in sys.argv; os.makedirs(SORTIE, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); s = scene(*((640, 410) if br else (1024, 656)), 16 if br else 20); s.world.node_tree.nodes['Background'].inputs[1].default_value = .3; ECR = '/home/claude/raw/eq_boutiques/polices/ardoise.ttf'; ECR = ECR if os.path.exists(ECR) else None
    c = bpy.data.cameras.new('c'); c.angle = 2 * math.atan(2.5 / 5); c.clip_start = 4.98; c.clip_end = 40; cam = None
    import fcntl; ver = [open(f'/tmp/lyon-verrou-{k}', 'w') for k in (1, 2)]; libre = lambda: next((v for v in ver if prend(v)), None)
    def prend(v):
        try: fcntl.flock(v, fcntl.LOCK_EX | fcntl.LOCK_NB); return True
        except OSError: return False
    def libere(v):
        if v.name != '/dev/null': fcntl.flock(v, fcntl.LOCK_UN)
    for n in noms:
        v = open('/dev/null') if os.environ.get('LYON_VERROU') else None   # lancé par tools/verrou.sh --fond : la place est déjà prise
        while not v:
            v = libre()
            if not v: time.sleep(1.5)
        t = time.time(); vide(); R.seed(hash(n) % 1000 if 0 else sum(map(ord, n))); cam = bpy.data.objects.new('cam', c); cam.location = (0, -5, 1.6015); cam.rotation_euler = (math.pi / 2, 0, 0); bpy.context.scene.collection.objects.link(cam); s.camera = cam
        P[n][1](); import devants; devants.D.get(n, lambda: None)(); json.dump([[round(v, 5) for v in (.5 + x / 5 * 5 / (5 + y), .5 - (z - 1.6015) / 3.203 * 5 / (5 + y), l / 10 * 5 / (5 + y), h / 6.406 * 5 / (5 + y))] for x, y, z, l, h in ECRITS], open(SORTIE + n + '.json', 'w')); ECRITS.clear()
        if '--textes' in sys.argv: print(n, flush=True); libere(v); continue
        im = rend('/tmp/bq_int.exr'); d = profondeur('/tmp/bq_prof.exr', maxi=PROF); L = im @ np.array([.0722, .7152, .2126], np.float32); ev = math.log2(.30 / max(1e-3, float(np.exp(np.log(np.maximum(L, 1e-3)).mean())))); ev = min(max(ev, -3), 4) * .85
        o = developpe(im, ev); cv2.imwrite(f"{SORTIE}{n}{'_b' if br else ''}.png.tmp.png", np.dstack([o[..., ::-1], (d / PROF * 255 + .5).astype(np.uint8)])); os.replace(f"{SORTIE}{n}{'_b' if br else ''}.png.tmp.png", f"{SORTIE}{n}{'_b' if br else ''}.png"); print(n, round(time.time() - t, 1), 's', 'ev', round(ev, 2), flush=True); libere(v); time.sleep(.5)   # la place est rendue aux autres équipes entre deux pièces
