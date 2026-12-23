"""Chez Mado : le bouchon de la rue René-Leynaud. Huit tables à carreaux rouges, long comptoir de zinc, la Nappe dans son cadre, cuisine ouverte, chambre froide, cave."""
from gabarits import *
W0, W1, D, H, Y0 = -4.9, 5.1, 10.4, 3.55, .34; YC = 14.6
BOIS_R = lambda: mat('boiserie rouge', '5A2A20', .38, tex='Wood066', t=1.1)
NOYER = lambda: mat('noyer fonce', '5E3B25', .42, tex='Wood066', t=1.1)
CREME = lambda: mat('mur creme', 'E3CDA0', .85, tex='Plaster001', t=2.4)
def motif(nom, fab):
    p = f'{TMP}{nom}_Color.jpg'
    if not os.path.exists(p): cv2.imwrite(p, fab()[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 95])
    return nom
def vichy(c=(168, 34, 34), n=512, k=16):
    im = np.full((n, n, 3), 240, np.float32); a = (np.arange(n) // (n // (2 * k)) % 2).astype(np.float32); q = (a[None] + a[:, None]) / 2; g = np.random.default_rng(1).standard_normal((n, n, 1)) * 4; return np.clip(im * (1 - q[..., None]) + np.array(c) * q[..., None] + g, 0, 255).astype(np.uint8)
def nappe_paix():
    """la Nappe : papier gaufré taché de vin, quatre écritures, quatre signatures, 1998"""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (1100, 700), (232, 220, 190)); d = ImageDraw.Draw(im); g = random.Random(8); pol = [f'/home/claude/raw/eq_boutiques/polices/{q}' for q in os.listdir('/home/claude/raw/eq_boutiques/polices')] if os.path.isdir('/home/claude/raw/eq_boutiques/polices') else []; main = next((p for p in pol if 'caveat' in p.lower()), None) or next((p for p in pol if 'ardoise' in p.lower()), None); F = lambda t: ImageFont.truetype(main, t) if main else ImageFont.load_default(t)
    d.text((550, 60), 'Paix des quatre maisons', font=F(64), fill=(52, 44, 70), anchor='mm'); [d.text((90, 140 + 44 * k), t, font=F(34), fill=(58, 48, 66)) for k, t in enumerate(('Les pentes aux uns, l’eau aux autres.', 'Le haut ne descend pas. Le bas ne monte pas.', 'On ne casse plus de vitrines.', 'Le premier qui rompt paie sa tournée', 'jusqu’à la fin des temps.', 'Fait à table, le 19 novembre 1998.'))]
    for x, y, t, c in ((140, 520, 'B. Perrachon', (40, 40, 90)), (420, 560, 'Mère Grenaille', (110, 30, 30)), (700, 510, 'Valfleury', (30, 60, 40)), (880, 590, 'le Goujon', (30, 30, 30))): d.text((x, y), t, font=F(46), fill=c)
    a = np.array(im).astype(np.float32); yy, xx = np.mgrid[0:700, 0:1100].astype(np.float32)
    for x, y, r in ((820, 230, 92), (905, 300, 80), (300, 470, 70)): q = np.abs(np.hypot(xx - x, yy - y) - r); a *= 1 - (np.exp(-(q / 5) ** 2) * .5 + (np.hypot(xx - x, yy - y) < r) * .06)[..., None] * np.array([.35, .85, .75])
    b = cv2.GaussianBlur(np.random.default_rng(2).standard_normal((700, 1100)).astype(np.float32), (0, 0), 30) * 30; a *= (1 + .05 * b)[..., None]; a *= 1 - .05 * ((np.abs(xx % 275 - 137) < 2) | (np.abs(yy % 350 - 175) < 2))[..., None]; return np.clip(a, 0, 255).astype(np.uint8)
def rue_floue(graine=3, w=1024, h=512, chaud=1.):
    """ce qu'on devine dehors par les vitres : façades ocre, porte bleue, pavés, ciel ; très flou"""
    g = np.random.default_rng(graine); im = np.zeros((h, w, 3), np.float32); x = 0; T = [(206, 172, 122), (196, 146, 104), (214, 190, 150), (188, 128, 92), (222, 204, 170)]
    while x < w:
        l = int(g.uniform(110, 210)); c = np.array(T[g.integers(5)], np.float32) * g.uniform(.85, 1.08); im[:, x:x + l] = c
        for y in range(-20, int(h * .62), 118):
            for u in range(x + 18, x + l - 40, 62): im[max(0, y):max(0, y + 78), u:u + 34] = (92, 98, 104); im[max(0, y):max(0, y + 78), u - 9:u] = c * .72; im[max(0, y):max(0, y + 78), u + 34:u + 43] = c * .72
        q = [(58, 74, 92), (96, 44, 40), (60, 84, 66), (120, 96, 70)][g.integers(4)]; im[int(h * .66):int(h * .90), x + 14:x + l - 14] = q; im[int(h * .70):int(h * .88), x + 26:x + l - 60] = (150, 140, 120); x += l
    im[int(h * .90):] = (120, 114, 106); im = cv2.GaussianBlur(im, (0, 0), 9); im *= (np.linspace(1.15, .72, h)[:, None, None]); return np.clip(im * chaud, 0, 255).astype(np.uint8)
def dehors(x0, x1, z0, z1, y, im, e=1.):
    """toile de fond derrière les vitres ; son éclat suit le jour (matière « dehors »)"""
    m = mat('dehors ' + im.name, 'FFFFFF', 1., img=im, emet=e); me = maillage('dehors', [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)][::-1], [(0, 1, 2, 3)], m, [(1, 1), (0, 1), (0, 0), (1, 0)]); o = objet(me, 0, 0, 0); return libre(o)
def bistrot_table(x, y, rot, cle='Dining Table/10', l=.72, garni=True, chaise='Dining Chair/8', n=2):
    tex = mat('nappe vichy', 'FFFFFF', .92, tex=motif('VichyRouge', vichy), t=.56, brut=True)
    with ici(x, y, rot):
        met(cle, 0, 0, 0, 0, l=l, bloc=1, nom='table'); z = .76; q = l / 2 + .02; libre(boite(-q, q, -q, q, z - .012, z - .004, tex)); libre(objet(maillage('n', *drape(q, q, .24), tex, lisse=True), 0, 0, z - .004)); z -= .003
        if garni: nu([Vector(ici.pile[-1] @ Vector(v)) for v in ((-.27, -.27, z + .002), (.27, -.27, z + .002), (.27, .27, z + .002), (-.27, .27, z + .002))], mat('nappe papier', 'F3EFE4', .9))
        for k in range(n):
            s = 1 if k == 0 else -1; met(chaise, RND.uniform(-.03, .03), s * (l / 2 + .20 + RND.uniform(0, .07)), 0, (0 if s > 0 else 180) + RND.uniform(-9, 9), h=.86, q=1.1)
            if garni: met('Dinner Plate/1', 0, s * .21, z, 0, l=.24, sans=1, q=.8); libre(boite(-.155, -.143, s * .21 - .1, s * .21 + .1, z, z + .004, INOX())); libre(boite(.143, .157, s * .21 - .1, s * .21 + .1, z, z + .004, INOX())); met('Wine Glass/1', .17, s * .10, z, 0, h=.17, sans=1, q=.8); libre(objet(petit(.10, .10, .035, mat('serviette rouge', '8E2A26', .95, tex='Fabric036', t=.2), .01), 0, s * .21, z + .014, .4))
        if garni: libre(objet(pot_lyonnais(), .02, .02, z, 1.)); met('Salt Shaker/1', -.12, .03, z, 0, h=.08, sans=1); libre(objet(petit(.09, .05, .045, mat('corbeille', '9A7040', .9), .012), -.17, -.03, z)); [met('s:food_prepared_baguette_b01', 0, 0, -9, 0, l=.1, sans=1) if False else None]
def pot_lyonnais():
    """le pot de 46 cl à cul épais"""
    return forme('pot', lambda: fond([tour([(0, 0), (.036, 0), (.038, .01), (.038, .15), (.028, .20), (.0155, .235), (.0155, .285), (.019, .288), (.019, .297), (0, .297)], mat('vin rouge', '3A0A10', .08, vernis=.6), 14), tour([(.0385, 0), (.0385, .028), (0, .028)], mat('cul du pot', 'B9C7BE', .08), 14)]))
def ardoise(x, y, z, l, h, L, face, t=44):
    I = image_np('ard_' + str(abs(hash(tuple(L))) % 10 ** 7), mots(L, int(620 * l / h) if l > h else 620, 620 if l > h else int(620 * h / l), (34, 38, 36), (238, 234, 222), police=ECRIT, taille=t)); return tableau(x, y, z, l, h, I, NOYER(), face)
ECRIT = '/home/claude/raw/eq_boutiques/polices/ardoise.ttf'; ECRIT = ECRIT if os.path.exists(ECRIT) else None
def bouchon():
    nettoie(); cr, br, no = CREME(), BOIS_R(), NOYER(); dal = mat('carreaux ciment', 'FFFFFF', .42, tex='Tiles131', t=1.15, brut=True); fa = mat('faience cuisine', 'F2F0EA', .16, tex='Tiles011', t=1.0); sc = mat('sol cuisine', 'E4DED2', .4, tex='Tiles002', t=1.2)
    # --- salle
    sol(W0, W1, Y0, D, 0, dal); BA = [(-4.35, -1.05), (1.05, 4.35)]; PO = (-.52, .52); T = [(a, b, .82, 2.85) for a, b in BA] + [(PO[0], PO[1], 0, 2.85)]; mur(W0, Y0, W1, Y0, H, cr, [(a - W0, b - W0, c, d) for a, b, c, d in T]); mur(W1, Y0, W1, D, H, cr); PF = (2.0, 3.0); PP = (-2.2, 1.2); PC = (-4.45, -3.55)
    mur(W1, D, W0, D, H, cr, [(W1 - PF[1], W1 - PF[0], 0, 2.12), (W1 - PP[1], W1 - PP[0], 1.06, 2.05), (W1 - PC[1], W1 - PC[0], 0, 2.05)]); mur(W0, D, W0, Y0, H, cr)
    # boiseries basses et cimaise
    for (x0, y0, x1, y1), tr in (((W1, Y0, W1, D), ()), ((W0, D, W0, Y0), ()), ((W1, D, W0, D), ((W1 - PF[1] - .1, W1 - PF[0] + .1), (W1 - PC[1] - .1, W1 - PC[0] + .1))), ((W0, Y0, W1, Y0), ((PO[0] - W0 - .06, PO[1] - W0 + .06),))):
        L = math.hypot(x1 - x0, y1 - y0); r = math.degrees(math.atan2(y1 - y0, x1 - x0)); u = 0.; hb = .80 if y0 == y1 == Y0 else 1.12
        for a, b in list(tr) + [(L, L)]:
            if a - u > .15:
                with ici(x0 + (x1 - x0) * u / L, y0 + (y1 - y0) * u / L, r):
                    l = a - u; libre(boite(0, l, 0, .03, 0, hb, br, .003)); libre(boite(0, l, 0, .055, hb, hb + .045, br, .008)); libre(boite(0, l, 0, .05, 0, .13, br, .006)); n = max(1, round(l / .62)); [libre(boite(l * k / n + .07, l * (k + 1) / n - .07, .028, .042, .22, hb - .09, br, .01)) for k in range(n)]
            u = b
    plafond(W0, W1, Y0, D, H, mat('plafond ocre', 'D9C08E', .9, tex='Plaster001', t=2.4)); [libre(boite(W0, W1, y - .10, y + .10, H - .24, H, no, .012)) for y in np.arange(1.25, D, 1.55)]; libre(boite(-1.55, -1.33, Y0, D, H - .40, H - .22, no, .015)); [libre(boite(-1.52, -1.36, y - .08, y + .08, 0, H - .40, no, .012)) or None for y in (4.35, 8.2)]
    [boite(-1.52, -1.36, y - .08, y + .08, 0, H - .4, no).__setitem__('bloc', 1) for y in (4.35, 8.2)]
    # vitrine vue du dedans, brise-bise, rue
    rue = image_np('rue_floue', rue_floue()); dehors(W0 - .5, W1 + .5, -.4, 3.4, -1.2, rue, 1.5)
    for a, b in BA:
        tableau_baie(a, b, .82, 2.85, .08, Y0, br, no)
        for k in range(3): u0, u1 = a + (b - a) * k / 3, a + (b - a) * (k + 1) / 3; [libre(boite(p, q, .08, .14, c, d, br, .004)) for p, q, c, d in ((u0, u0 + .05, .82, 2.85), (u1 - .05, u1, .82, 2.85), (u0, u1, .82, .88), (u0, u1, 2.79, 2.85), (u0, u1, 2.28, 2.33))]; nu([(u1 - .05, .11, .88), (u0 + .05, .11, .88), (u0 + .05, .11, 2.8), (u1 - .05, .11, 2.8)], VITRE())
        libre(cyl((a + b) / 2, .19, 0, .012, .009, LAITON(), 8)).matrix_world = Matrix.Translation(((a + b) / 2, .20, 1.56)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Scale((b - a) / .012, 4, (0, 0, 1)); rideau_tissu(a + .04, b - .04, .20, .94, 1.55, 'EFE8D6', 12, .022)
        objet(plante(1, .42, (.18, .06)), a + .4, .22, .83, 0, .8, c='8E3B2A')
    tableau_baie(PO[0], PO[1], 0, 2.85, .08, Y0, br); [libre(boite(p, q, .08, .13, c, d, br, .004)) for p, q, c, d in ((-.52, -.41, 0, 2.85), (.41, .52, 0, 2.85), (-.41, .41, 0, .45), (-.41, .41, 2.08, 2.2), (-.41, .41, 2.77, 2.85), (-.41, .41, 1.0, 1.05))]; nu([(.41, .11, .45), (-.41, .11, .45), (-.41, .11, 2.8), (.41, .11, 2.8)], VITRE()); libre(cyl(.33, .17, .98, 1.12, .012, LAITON(), 8)); libre(boite(-.5, .5, .45, 1.15, .001, .014, mat('paillasson', '6A5334', .95, tex='Carpet014', t=.5), .003))
    # --- comptoir de zinc
    zi, X0, X1, Ya, Yb = mat('zinc', 'B7BCBE', .30, .85), 3.18, 3.78, 3.2, 8.9; o = boite(X0 + .05, X1, Ya, Yb, 0, 1.04, br, .004); o['bloc'] = 1; o['nom'] = 'comptoir'; n = 7; [libre(boite(X0 + .028, X0 + .05, Ya + (Yb - Ya) * k / n + .06, Ya + (Yb - Ya) * (k + 1) / n - .06, .2, .92, br, .012)) for k in range(n)]
    libre(boite(X0 - .06, X1 + .02, Ya - .08, Yb + .06, 1.04, 1.085, zi, .018)); libre(boite(X0 - .07, X0 - .045, Ya - .09, Yb + .07, 1.03, 1.075, zi, .01)); q = libre(cyl(0, 0, 0, 1, .017, LAITON(), 10)); q.matrix_world = Matrix.Translation((X0 - .10, Ya, .22)) @ Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Scale(Yb - Ya, 4, (0, 0, 1)); [libre(boite(X0 - .11, X0 + .05, y - .01, y + .01, .21, .23, LAITON())) for y in np.arange(Ya + .2, Yb, .9)]
    [met('Swivel Bar Stool/5', X0 - .52, y, 0, 90, h=.76, nom='tabouret') for y in (4.2, 5.3, 6.4, 7.5)]; met('Beer Tap/2', X0 + .3, 4.6, 1.085, -90, h=.46, sans=1); met('Cash Register/10', X0 + .33, 3.55, 1.085, 90, l=.40, sans=1); met('Desk Telephone/1', X0 + .3, 8.55, 1.085, 90, l=.24, sans=1); met('Service Bell/1', X0 + .12, 4.0, 1.085, 0, l=.08, sans=1); [libre(objet(pot_lyonnais(), X0 + .16 + .1 * (k % 2), 5.5 + .12 * k, 1.085)) for k in range(6)]; [met('Drinking Glass/1', X0 + .38 + .08 * (k % 3), 6.6 + .085 * (k // 3), 1.085, 0, h=.10, sans=1, q=.7) for k in range(12)]; met('Cake Stand/1', X0 + .3, 7.55, 1.085, 0, l=.30, sans=1); objet(forme('tarte', lambda: fond([tour([(0, .02), (.135, .02), (.14, .035), (.15, .034), (.142, 0), (0, 0)], mat('croute', 'B9803E', .8), 24), tour([(0, .026), (.134, .026)], mat('praline', 'C2283A', .25, tex='Rock054', t=.12), 24)])), X0 + .3, 7.55, 1.085 + dim('Cake Stand/1')[2] * .30 / dim('Cake Stand/1')[0] - .012)
    # derrière : étagères à bouteilles, glace, la Nappe
    with ici(W1, 6.1, -90):
        libre(boite(-2.7, 2.7, -.42, 0, 0, .92, no, .004)); libre(boite(-2.72, 2.72, -.45, 0, .92, .96, mat('marbre comptoir', 'E9E4DA', .2, tex='Marble001', t=1.2), .006)); libre(boite(-.95, .95, -.02, -.005, 1.06, 1.62, mat('miroir', 'D8DCDC', .04, 1)))
        for x0, x1 in ((-2.68, -1.05), (1.05, 2.68)):
            for z in (1.12, 1.50, 1.88): libre(boite(x0, x1, -.22, 0, z, z + .028, no, .004)); bouteilles((0, 1, 2, 3), pas=.092, rangs=2)(x0 + .05, x1 - .05, .22, z + .03, .34)
        [libre(boite(x - .02, x + .02, -.23, 0, .96, 2.28, no, .004)) for x in (-2.7, -1.04, 1.04, 2.7)]; libre(boite(-2.74, 2.74, -.27, 0, 2.24, 2.32, no, .012)); [met('Coffee Mug/1', -.8 + .12 * k, -.2, .965, 200, h=.08, sans=1, q=.6) for k in range(4)]; met('Commercial Espresso Machine/5', .35, -.22, .965, 0, l=.62, sans=1, q=.8); lampe(0, -.3, 1.62, 16, 'FFC27E', l=(1.6, .05), vise=ici.pile[-1] @ Vector((0, -.1, .9)))
        c = tableau(0, 0, 2.80, 1.10, .70, image_np('nappe_paix', nappe_paix()), mat('cadre dore', 'B78A3C', .35, .9), 'fond', ep=.045, marge=.075); c['nom'] = 'cadre'; lampe(0, -.42, 3.2, 12, 'FFD9A0', l=(.8, .05), vise=ici.pile[-1] @ Vector((0, 0, 2.75))); libre(boite(-.35, .35, -.36, -.30, 3.20, 3.235, LAITON(), .01)); [libre(boite(x - .008, x + .008, -.33, 0, 3.21, 3.225, LAITON())) for x in (-.3, .3)]
    [met('Hanging Pot Rack/1', 0, 0, -20, sans=1) if False else None]
    # --- tables
    TB = [(-3.95, 1.75, 90), (-3.95, 3.55, 90), (-3.95, 5.35, 90), (-3.95, 7.15, 90), (.35, 2.35, 0), (.35, 4.35, 0), (.35, 6.35, 0), (2.05, 1.6, 90)]; [bistrot_table(x, y, r) for x, y, r in TB]; bistrot_table(-2.6, 9.35, 90, l=.72, n=2)
    libre(boite(W0 + .02, W0 + .45, 1.0, 8.0, .0, .44, br, .006)); libre(boite(W0 + .02, W0 + .47, 1.0, 8.0, .44, .50, mat('moleskine', '6E1D1E', .35, tex='Leather009', t=.5), .02)); libre(boite(W0 + .03, W0 + .13, 1.0, 8.0, .52, .98, mat('moleskine', '6E1D1E', .35, tex='Leather009', t=.5), .03)) if False else None
    # --- murs : cadres, cuivres, ardoises, réclames, ail
    G = random.Random(4)
    for k, (y, z, l, h) in enumerate(((1.2, 2.0, .42, .54), (1.85, 1.75, .5, .38), (1.95, 2.25, .34, .26), (3.0, 2.05, .62, .46), (3.75, 1.7, .30, .38), (4.35, 2.1, .5, .66), (5.1, 1.78, .44, .34), (5.8, 2.1, .6, .44), (6.6, 1.85, .36, .48), (7.3, 2.15, .54, .4), (7.95, 1.75, .3, .4))): affiche(W0 + .005, y, z, l, h, im_toile(40 + k, int(300 * l / h), 300, ('paysage', 'taches', 'champ', 'paysage')[k % 4]), 'g', ('6B4A2C', 'B78A3C', '2A211A')[k % 3])
    ardoise(W0 + .01, 9.25, 1.95, .95, 1.25, ['#À midi', 'Salade lyonnaise', 'Quenelle de brochet', 'Tablier de sapeur', 'Saucisson brioché', 'Cervelle de canut', 'Tarte à la praline', 'Le pot : 12 €'], 'g', 50); ardoise(-2.95, D - .01, 2.55, .8, .55, ['#Ici on mange', 'ce qu’il y a'], 'fond', 60)
    cu = mat('cuivre', 'B8683A', .26, 1); poele = lambda r: forme(('cu', r), lambda: tour([(0, 0), (r * .82, 0), (r, .02), (r, .06), (r + .004, .06), (r + .004, .065), (r - .008, .065), (r - .008, .02), (0, .02)], cu, 24)); libre(boite(-2.3, 1.3, D - .06, D - .035, 2.52, 2.55, FER()))
    for k in range(9): r = (.15, .13, .11, .095)[k % 4]; x = -2.1 + k * .41; libre(objet(poele(r), x, D - .05, 2.30, 0, rx=math.pi / 2)); libre(boite(x - .012, x + .012, D - .07, D - .06, 2.30 + r, 2.54, cu))
    for k in range(3): # tresses d'ail
        for i in range(11): libre(objet(forme('ail', lambda: tour([(0, -.028), (.022, -.018), (.027, 0), (.012, .022), (.004, .035), (0, .035)], mat('ail', 'EDE3D2', .7), 9)), 1.55 + .22 * k + .022 * (-1) ** i, D - .07, 2.52 - .045 * i, i, 1.1))
    met('Cuckoo Clock/1', 3.55, D - .02, 2.1, 0, h=.52, sans=1); met('Coat Rack/2', 1.5, D - .03, 1.6, 0, l=.1, sans=1) if False else None; met('Trophy Cup/1', -4.7, 9.9, 1.18, 40, h=.32, sans=1)
    for x, y in ((-3.6, 1.9), (-3.6, 4.4), (-3.6, 6.9), (.35, 2.4), (.35, 5.3), (-.6, 8.4), (2.35, 3.2)): met('Pendant Light/9', x, y, 2.18, 0, l=.34, sans=1, q=.7); libre(cyl(x, y, 2.9, H - .2, .004, NOIR(), 5)); lampe(x, y, 2.16, 34, 'FFC27E', r=.09)
    for y in (4.3, 6.1, 7.9): met('Pendant Light/2', 3.45, y, 2.05, 0, l=.2, sans=1, q=.7); lampe(3.45, y, 2.0, 16, 'FFC27E', r=.06)
    # --- cuisine
    mur(W0, D + .02, W1, D + .02, 2.9, fa, [(PC[0] - W0, PC[1] - W0, 0, 2.05), (PP[0] - W0, PP[1] - W0, 1.06, 2.05), (PF[0] - W0, PF[1] - W0, 0, 2.12)]); mur(W1, D, W1, YC, 2.9, fa); mur(W1, YC, -3.2, YC, 2.9, fa, [(1.0, 1.95, 0, 2.08)]); mur(-3.2, YC, -3.2, D, 2.9, fa); sol(-3.2, W1, D, YC, 0, sc); plafond(-3.2, W1, D, YC, 2.9, mat('plafond cuisine', 'F1EFE8', .8)); tableau_baie(PP[0], PP[1], 1.06, 2.05, D, D + .02, no); libre(boite(PP[0] - .05, PP[1] + .05, D - .16, D + .30, 1.02, 1.06, no, .006)); [libre(boite(a, b, D - .03, D + .02, c, d, no, .006)) for a, b, c, d in ((PP[0] - .1, PP[0], 1.0, 2.15), (PP[1], PP[1] + .1, 1.0, 2.15), (PP[0], PP[1], 2.05, 2.15))]
    for a, b, h in ((PF[0], PF[1], 2.12), (PC[0], PC[1], 2.05)): [libre(boite(p, q, D - .05, D + .05, c, d, no, .006)) for p, q, c, d in ((a - .09, a, 0, h + .08), (b, b + .09, 0, h + .08), (a, b, h, h + .08))]
    for s in (-1, 1): p = libre(boite(-.24, .24, -.02, .02, .22, 1.95, no, .01)); p.matrix_world = Matrix.Translation((2.5 + s * .5, D, 0)) @ Matrix.Rotation(math.radians(s * 62), 4, 'Z') @ Matrix.Translation((-s * .25, 0, 1.085))
    ino = INOX(); met('Freestanding Gas Range/7', 1.2, YC - .5, 0, 0, l=1.25, bloc=1, q=.8); met('Range Hood/10', 1.2, YC - .42, 1.85, 0, l=1.6, sans=1); [met(k, x, YC - .5 + dy, .91, r, l=l, sans=1) for k, x, dy, r, l in (('Stock Pot/1', .85, .12, 0, .3), ('Saucepan/1', 1.45, -.12, 30, .36), ('Frying Pan/1', 1.5, .2, 200, .42), ('Dutch Oven/1', .85, -.2, 0, .28))]
    boite(-1.9, .5, YC - .7, YC, 0, .88, ino, .006)['bloc'] = 1; libre(boite(-1.95, .52, YC - .74, YC, .88, .92, ino, .006)); boite(-1.6, 1.4, 11.75, 12.45, .82, .88, ino, .006)['bloc'] = 1; [libre(boite(x - .02, x + .02, y - .02, y + .02, 0, .82, ino)) for x in (-1.55, 1.35) for y in (11.8, 12.4)]; libre(boite(-1.55, 1.35, 11.8, 12.4, .24, .27, ino)); [met(k, x, y, .88, r, l=l, sans=1) for k, x, y, r, l in (('Cutting Board/1', -.9, 12.1, 10, .42), ('Mixing Bowl/1', -.2, 12.0, 0, .28), ('Mixing Bowl/2', .2, 12.25, 0, .22), ('Colander/1', .8, 12.1, 0, .3), ('Knife Block/1', 1.2, 12.3, 30, .14))]; [met('Potato/1', -1.0 + .07 * k, 12.05 + .05 * (k % 3), .90, 70 * k, l=.075, sans=1, q=.6) for k in range(6)]
    met('Commercial Refrigerator/5', 4.45, 13.6, 0, -90, h=1.95, bloc=1); boite(W1 - .16, W1 - .02, 11.0, 12.1, .0, 2.12, mat('porte froide', 'D5D9DA', .28, .8), .01)['nom'] = 'chambre_froide'; libre(boite(W1 - .23, W1 - .16, 11.12, 11.2, .85, 1.35, ino, .01)); lampe(.4, 12.4, 2.8, 70, 'FFF0DC', l=(2.2, .2)); libre(boite(-.7, 1.5, 12.3, 12.5, 2.84, 2.88, mat('tube', 'FFF6E8', emet=5))); lampe(3.6, 12.6, 2.8, 26, 'FFF0DC', l=(.8, .2)); etagere_murale(-.7, YC, 1.55, 2.2, .3, ino, series(['Dinner Plate/1', 'Soup Bowl/1', 'Dinner Plate/10', 'Casserole Dish/1'], .3, l=.25)); porte(W1 - 1.0 - .475, YC - .02, 0, .86, 2.02, '8A938F')
    # cave : départ d'escalier derrière la porte de gauche
    mur(-4.5, D, -4.5, YC, 2.9, PIERRE_C()); mur(-3.45, YC, -3.45, D, 2.9, PIERRE_C()); mur(-3.45, YC, -4.5, YC, 2.9, PIERRE_C()); sol(-4.5, -3.45, D, 12.3, 0, mat('dalle cave', '9A8F7C', .9, tex='Tiles130', t=1.6)); [libre(boite(-4.5, -3.45, 12.3 + .27 * k, 12.6 + .27 * k, -.19 * (k + 1) - .2, -.19 * (k + 1), mat('dalle cave', '9A8F7C', .9, tex='Tiles130', t=1.6), .01)) for k in range(8)]; plafond(-4.5, -3.45, D, YC, 2.3, PIERRE_C()); ampoule(-3.98, 11.4, 2.02, 14, fil=2.3); boite(-4.5, -3.45, 12.35, 12.45, 0, 1.0, FER())['bloc'] = 1
PIERRE_C = lambda: mat('pierre cave', 'B8A582', .95, tex='Bricks083', t=2.2)
PLAN = dict(H=H, sols=[[W0, W1, Y0, D, 0, 0, '', 'carreaux'], [-3.2, W1, D, YC, 0, 0, '', 'carrelage'], [-4.5, -3.45, D, 12.4, 0, 0, '', 'pierre']], plafonds=[[W0, W1, Y0, D, H, 'blanc'], [-3.2, W1, D, YC, 2.9, 'blanc'], [-4.5, -3.45, D, YC, 2.3, 'pierre']],
    murs=[[W1, Y0, W0, Y0, 0, H, 'bois'], [W1, YC, W1, Y0, 0, H, 'enduit'], [W0, Y0, W0, D, 0, H, 'enduit'], [W0, D, -4.45, D, 0, H, 'enduit'], [-3.55, D, 2.0, D, 0, H, 'enduit'], [3.0, D, W1, D, 0, H, 'enduit'], [-3.2, YC, W1, YC, 0, 2.9, 'carrelage'], [-3.2, D, -3.2, YC, 0, 2.9, 'carrelage'], [-4.5, D, -4.5, 12.4, 0, 2.3, 'pierre'], [-3.45, 12.4, -3.45, D, 0, 2.3, 'pierre'], [-4.5, 12.38, -3.45, 12.38, 0, 2.3, 'pierre'], [W1 - .45, 3.4, W1 - .45, 8.8, 0, 1.0, 'bois']],
    lampes=[[x, y, 2.16, 4, 7] for x, y in ((-3.6, 1.9), (-3.6, 4.4), (-3.6, 6.9), (.35, 2.4), (.35, 5.3), (3.45, 6.1))] + [[.4, 12.4, 2.7, 6, 8]],
    points=dict(porte=[0, .85, 0, 0], dedans=[0, 1.7, 0, 0], comptoir=[2.3, 5.85, 0, 90], caisse=[2.45, 3.55, 0, 90], employe=[4.2, 5.6, 0, -90], table_1=[-3.0, 1.75, 0, -90], table_2=[-3.0, 3.55, 0, -90], table_3=[-3.0, 5.35, 0, -90], table_4=[-3.0, 7.15, 0, -90], table_5=[-.45, 2.35, 0, 90], table_6=[-.45, 4.35, 0, 90], table_7=[-.45, 6.35, 0, 90], table_8=[2.0, 2.45, 0, 180], table_patron=[-1.85, 9.35, 0, -90], cuisine=[.1, 13.3, 0, 0], cave=[-3.98, 11.2, 0, 0], cadre=[4.2, 6.1, 0, 90], chambre_froide=[4.2, 11.55, 0, 90], telephone=[2.55, 8.9, 0, 60], client_1=[2.4, 7.0, 0, 90], client_2=[2.4, 4.75, 0, 90], client_3=[-.5, 8.7, 0, -120], couvert_1=[4.25, 8.4, 0, -90], couvert_2=[4.25, 3.8, 0, -90], couvert_3=[-.2, 11.35, 0, 0], sortie_secours=[3.6, 13.9, 0, 0]),
    ambiance=dict(couleur=[1, .82, .6], lumiere=.3, jour=.1), cadrages={'0': dict(de=[-.3, .75, 1.65], vers=[1.6, 8.6, 1.35], fov=74, ambiance='apresmidi'), '1': dict(de=[1.9, 9.7, 1.65], vers=[-1.6, 1.2, 1.2], fov=72, ambiance='apresmidi'), '2': dict(de=[1.6, 7.6, 1.6], vers=[5.0, 5.9, 2.0], fov=62, ambiance='apresmidi')})
if __name__ == '__main__':
    br = '--brouillon' in sys.argv; bouchon(); lampe(0, -.9, 1.9, 300, 'E4ECFF', l=(9.4, 2.6), vise=(0, 5, 1.0)); S = Soupe(.4 if br else .62); c = Cuisson('bouchon_mado', S, dens=14 if br else 26, cote=1024, rayons=40 if br else 80); c.eclaire()
    for k in (sys.argv[sys.argv.index('--vues') + 1].split(',') if '--vues' in sys.argv else ['0', '1', '2']): v = PLAN['cadrages'][k]; c.apercu(f'/tmp/bouchon_{k}.jpg', v['de'], v['vers'], v['fov'], 960, 540)
    if not br: from paquet_lieu import ecrit; ecrit(c, {**PLAN, 'plus': BLOCS}, (-.6, 5.2, 1.7), (W0, Y0, 0, W1, D, H))
