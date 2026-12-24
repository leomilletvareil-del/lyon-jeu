"""Gros œuvre et objets faits main des vrais intérieurs. Même repère que cuisson.py : x à droite vu de la rue, y vers l'intérieur, z haut. Tout ce qui est posé ici est un objet Blender (atelier.py)."""
from cuisson import *
import modeles
from garnir import *
_cat = None
def prend(cle):
    """télécharge au besoin un modèle « Genre/numéro » (usdcraft, Apache-2.0)"""
    global _cat
    if os.path.exists(_chemin(cle)): return cle
    if _cat is None:
        _cat, n = {}, {}
        reduit = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit', 'objets.json')
        if not os.path.exists(modeles.RAW + 'usdcraft-glb.jsonl') and os.path.exists(reduit): _cat = {k: ('u', {'file_name': f}) for k, f in json.load(open(reduit)).items()}  # ferme : la table réduite du kit
        for d in [] if _cat else modeles.lignes('usdcraft-glb.jsonl'): n[d['kind']] = n.get(d['kind'], 0) + 1; _cat[f"{d['kind']}/{n[d['kind']]}"] = ('u', d)
    modeles.chemin = _chemin; ok = modeles.tire((cle, _cat[cle])); modeles.chemin = chemin_sur; assert ok, cle; return cle
_chemin = modeles.chemin
def chemin_sur(cle):
    if not cle.startswith(('s:', 'o:')): prend(cle)
    return _chemin(cle)
modeles.chemin = chemin_sur
def met(cle, x, y, z=0, rot=0, h=None, l=None, s=1, c=None, q=1., **p):
    """pose un modèle ; rot = 0 : il regarde vers -y (la rue) ; q = soin du maillage ; p = propriétés (nom, bloc, sans, mat)"""
    o = pose(prend(cle), x, y, z, rot, h, l, s, c=c); o['qualite'] = q
    for k, v in p.items(): o[k] = v
    return o
BLOCS = []
def bloc(x0, x1, y0, y1, z0, z1, mat='bois', nom='', rot=0): BLOCS.append([x0, x1, y0, y1, z0, z1, rot, mat, nom])   # obstacle invisible (marche, balles)
def libre(o, **p):
    for k, v in ({'sans': 1} | p).items(): o[k] = v
    return o
def nu(P, m, **p):
    """polygone plan vu du côté où ses points tournent dans le sens direct, coordonnées du lieu"""
    me = maillage('nu', P, [tuple(range(len(P)))], m); o = bpy.data.objects.new('nu', me); bpy.context.scene.collection.objects.link(o); return libre(o, **p)
def mur(x0, y0, x1, y1, H, m, trous=(), z0=0., plinthe=None, hp=.12):
    """mur d'une seule face : on le voit en ayant l'intérieur à gauche de la direction (x0, y0) -> (x1, y1). trous = [(u0, u1, bas, haut)]"""
    L = math.hypot(x1 - x0, y1 - y0); dx, dy = (x1 - x0) / L, (y1 - y0) / L; q = lambda a, b, c, d: b - a > .005 and d - c > .005 and nu([(x0 + dx * b, y0 + dy * b, c), (x0 + dx * a, y0 + dy * a, c), (x0 + dx * a, y0 + dy * a, d), (x0 + dx * b, y0 + dy * b, d)], m); u = 0.
    for a, b, c, d in sorted(trous): q(u, a, z0, H); q(a, b, z0, c); q(a, b, d, H); u = b
    q(u, L, z0, H)
    if plinthe:
        u = 0.; n = (-dy, dx)
        for a, b in [(a, b) for a, b, c, d in sorted(trous) if c < z0 + .3] + [(L, L)]:
            if a - u > .02:
                e = .016; A, B = (x0 + dx * u, y0 + dy * u), (x0 + dx * a, y0 + dy * a); f = lambda p, w, z: (p[0] + n[0] * w, p[1] + n[1] * w, z); nu([f(B, e, z0), f(A, e, z0), f(A, e, z0 + hp), f(B, e, z0 + hp)], plinthe); nu([f(B, e, z0 + hp), f(A, e, z0 + hp), f(A, 0, z0 + hp), f(B, 0, z0 + hp)], plinthe)
            u = b
def sol(x0, x1, y0, y1, z, m): return nu([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)
def plafond(x0, x1, y0, y1, z, m): return nu([(x0, y1, z), (x1, y1, z), (x1, y0, z), (x0, y0, z)], m)
def tableau_baie(x0, x1, z0, z1, ya, yb, m, m_sol=None):
    """épaisseur du mur autour d'une baie de façade : de yb (dedans) à ya (menuiserie)"""
    nu([(x0, ya, z0), (x0, yb, z0), (x0, yb, z1), (x0, ya, z1)], m); nu([(x1, yb, z0), (x1, ya, z0), (x1, ya, z1), (x1, yb, z1)], m); nu([(x1, yb, z1), (x1, ya, z1), (x0, ya, z1), (x0, yb, z1)], m); nu([(x0, ya, z0), (x1, ya, z0), (x1, yb, z0), (x0, yb, z0)][::1], m_sol or m)
def fenetre(x0, x1, z0, z1, y, m, cols=2, rangs=5, imposte=.0, ep=.05, ouvert=0, glace=True, laiton=True):
    """croisée à petits bois : dormant, deux vantaux, crémone ; ouvert = angle du vantail droit (degrés)"""
    b = lambda a, c, d, e, y0=0., y1=ep: libre(boite(a, c, y + y0, y + y1, d, e, m, .004)); b(x0, x0 + .05, z0, z1); b(x1 - .05, x1, z0, z1); b(x0, x1, z0, z0 + .06, -.02, ep + .02); b(x0, x1, z1 - .05, z1); zi = z1 - .05
    if imposte: zi = z1 - .05 - imposte; b(x0 + .05, x1 - .05, zi - .06, zi); w = (x1 - x0 - .1) / (cols * 2); [b(x0 + .05 + w * k - .012, x0 + .05 + w * k + .012, zi, z1 - .05, .012, .036) for k in range(1, cols * 2)]; zi -= .06
    mi = (x0 + x1) / 2
    for s, (a, c) in enumerate(((x0 + .05, mi), (mi, x1 - .05))):
        def v(a, c):
            b(a, a + .055, z0 + .06, zi, .006, ep + .006); b(c - .055, c, z0 + .06, zi, .006, ep + .006); b(a + .055, c - .055, z0 + .06, z0 + .16, .006, ep + .006); b(a + .055, c - .055, zi - .055, zi, .006, ep + .006); h0, h1 = z0 + .16, zi - .055; W, n = c - a - .11, cols
            for k in range(1, n): b(a + .055 + W * k / n - .011, a + .055 + W * k / n + .011, h0, h1, .014, .040)
            for k in range(1, rangs): b(a + .055, c - .055, h0 + (h1 - h0) * k / rangs - .011, h0 + (h1 - h0) * k / rangs + .011, .014, .040)
            if glace: nu([(c - .05, y + .027, h0), (a + .05, y + .027, h0), (a + .05, y + .027, h1), (c - .05, y + .027, h1)], VITRE())
        if ouvert and s == 1:
            n0 = set(bpy.data.objects); v(a, c); pivot = Matrix.Translation((c, y, 0)) @ Matrix.Rotation(math.radians(-ouvert), 4, 'Z') @ Matrix.Translation((-c, -y, 0)); bpy.context.view_layer.update(); [setattr(o, 'matrix_world', pivot @ o.matrix_world) for o in bpy.data.objects if o not in n0]
        else: v(a, c)
    if laiton: libre(cyl(mi, y + ep + .022, z0 + .3, zi - .1, .008, LAITON(), 8)); libre(boite(mi - .02, mi + .02, y + ep, y + ep + .05, z0 + .95, z0 + 1.1, LAITON(), .006))
VITRE = lambda: mat('vitre fine', 'EAF2F2', .03, verre=1.)
LAITON, NOIR, INOX = lambda: mat('laiton', 'B98E46', .3, 1), lambda: mat('noir', '18181A', .4), lambda: mat('inox', 'C8CACC', .24, 1)
FER = lambda: mat('fer', '26272A', .45, .6)
def porte(x, y, rot, l=.86, h=2.08, c='D9D2C2', cadre=True, m=None, poignee=True):
    """porte pleine à panneaux ; son plan est y, elle regarde vers -y quand rot = 0"""
    m = m or mat(None, c, .45)
    with ici(x, y, rot):
        libre(boite(-l / 2, l / 2, -.02, .02, .005, h, m, .003))
        for a, b in ((.10, .80), (.92, h - .12)): [libre(boite(s * l / 4 - l / 4 + .07, s * l / 4 + l / 4 - .07, -.03, -.018, a, b, m, .008)) for s in (-1, 1)]
        if cadre: libre(boite(-l / 2 - .08, -l / 2, -.045, .03, 0, h + .08, m, .006)); libre(boite(l / 2, l / 2 + .08, -.045, .03, 0, h + .08, m, .006)); libre(boite(-l / 2 - .08, l / 2 + .08, -.05, .03, h, h + .09, m, .006))
        if poignee: libre(cyl(l / 2 - .09, -.05, .98, 1.02, .022, LAITON(), 12)); libre(boite(l / 2 - .19, l / 2 - .075, -.075, -.055, .99, 1.01, LAITON(), .005)); libre(boite(l / 2 - .115, l / 2 - .065, -.03, -.022, .88, 1.1, LAITON(), .004))
def tapis(x, y, l, p, im, rot=0, z=.0, ep=.012, frange=True, c='C9B48C'):
    """tapis à motif peint"""
    with ici(x, y, rot, z):
        me = maillage('tapis', [(-l / 2, -p / 2, ep), (l / 2, -p / 2, ep), (l / 2, p / 2, ep), (-l / 2, p / 2, ep)], [(0, 1, 2, 3)], mat(None, r=.95, img=im), [(0, 0), (1, 0), (1, 1), (0, 1)]); libre(objet(me, 0, 0, 0))
        m = mat('franges', c, .95); [libre(boite(-l / 2, l / 2, s * p / 2 - .004, s * p / 2 + .004, 0, ep, m)) for s in (-1, 1)]; [libre(boite(s * l / 2 - .004, s * l / 2 + .004, -p / 2, p / 2, 0, ep, m)) for s in (-1, 1)]
        if frange:
            V, F = [], []
            for s in (-1, 1):
                for k in range(int(p / .035)): a = -p / 2 + (k + .5) * .035; j = RND.uniform(-.012, .012); i = len(V); V += [(s * l / 2, a - .006, .008), (s * (l / 2 + .055), a - .004 + j, .003), (s * (l / 2 + .055), a + .004 + j, .003), (s * l / 2, a + .006, .008)]; F.append((i, i + 1, i + 2, i + 3) if s > 0 else (i + 3, i + 2, i + 1, i))
            libre(objet(maillage('fr', V, F, m), 0, 0, 0))
RND = random.Random(11)
def persan(graine=1, l=1024, h=680, fond=(112, 34, 32), champ=(38, 46, 66), clair=(214, 190, 150)):
    """tapis d'Orient inventé : champ, médaillon, bordures à rosettes, usure"""
    g = np.random.default_rng(graine); im = np.zeros((h, l, 3), np.float32); im[:] = fond; yy, xx = np.mgrid[0:h, 0:l].astype(np.float32); bord = np.minimum(np.minimum(xx, l - 1 - xx), np.minimum(yy, h - 1 - yy)); c = np.array(champ, np.float32); k = np.array(clair, np.float32); r2 = np.array([168, 96, 48], np.float32)
    im[bord > 92] = c; im[(bord > 14) & (bord < 20)] = k; im[(bord > 84) & (bord < 92)] = k; im[(bord > 78) & (bord < 81)] = r2
    def rose(cx, cy, r, a, b, n=8): d = np.hypot(xx - cx, yy - cy); t = np.arctan2(yy - cy, xx - cx); q = r * (.72 + .28 * np.cos(n * t)); im[d < q] = a; im[d < q * .62] = b; im[d < q * .3] = a
    for x in np.arange(52, l - 40, 64): [rose(x, y, 24, k, np.array(fond, np.float32) * .8) for y in (50, h - 51)]
    for y in np.arange(114, h - 100, 64): [rose(x, y, 24, k, np.array(fond, np.float32) * .8) for x in (50, l - 51)]
    for q, col in ((.98, fond), (.90, k), (.86, fond), (.60, r2), (.55, c), (.30, k), (.24, fond)): t = np.abs(xx - l / 2) / (l * .30 * q) + np.abs(yy - h / 2) / (h * .33 * q) + .07 * np.cos(xx / 16) * np.cos(yy / 16); im[(t < 1) & (bord > 92)] = np.array(col, np.float32)
    for _ in range(150): x, y = g.uniform(110, l - 110), g.uniform(110, h - 110); t = abs(x - l / 2) / (l * .30) + abs(y - h / 2) / (h * .33); (t > 1.12) and rose(x, y, g.uniform(7, 13), (r2, k, np.array(fond, np.float32))[g.integers(3)], c, 5)
    b = cv2.GaussianBlur(g.standard_normal((h, l)).astype(np.float32), (0, 0), 40) * 40; im *= (1 + .10 * b)[..., None]; im *= (1 + .05 * np.sin(yy * 1.6))[..., None]; im += g.standard_normal((h, l, 1)) * 5; return image_np(f'persan{graine}', np.clip(im, 0, 255).astype(np.uint8))
def marches(x0, x1, y0, y1, z0, z1, m, n=None, limon=.045, ml=None):
    """escalier de meunier le long de y : marches épaisses entre deux limons, sans contremarche"""
    n = n or max(3, round(abs(z1 - z0) / .24)); dy, dz = (y1 - y0) / n, (z1 - z0) / n
    for k in range(n): libre(boite(x0 + limon, x1 - limon, min(y0 + dy * k, y0 + dy * (k + 1)) - .015, max(y0 + dy * k, y0 + dy * (k + 1)) + .015, z0 + dz * (k + 1) - .042, z0 + dz * (k + 1), m, .005))
    e = .24; s = 1 if y1 > y0 else -1
    for x in (x0, x1 - limon):
        V = [(xx, y, z) for xx in (x, x + limon) for y, z in ((y0 - s * .12, z0), (y0 + s * .14, z0), (y1 + s * .02, z1 - e + .1), (y1 + s * .02, z1 + .02), (y1 - s * .12, z1 + .02), (y0 - s * .12, z0 + .1))]; F = [(0, 1, 2, 3, 4, 5), (11, 10, 9, 8, 7, 6)] + [(i, i + 6, (i + 1) % 6 + 6, (i + 1) % 6) for i in range(6)]; bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]; [bm.faces.new([vs[i] for i in f]) for f in F]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('limon'); bm.to_mesh(me); bm.free(); me.materials.append(ml or m); o = bpy.data.objects.new('limon', me); bpy.context.scene.collection.objects.link(o); libre(o)
def garde_corps(P, z, m, h=.95, pas=.12, main=None):
    """balustrade droite le long d'une ligne [(x, y), …] posée à z"""
    for (a, b), (c, d) in zip(P, P[1:]):
        L = math.hypot(c - a, d - b); r = math.degrees(math.atan2(d - b, c - a))
        with ici((a + c) / 2, (b + d) / 2, r, z):
            boite(-L / 2, L / 2, -.03, .03, h - .05, h, main or m, .008)['nom'] = 'garde_corps'; libre(boite(-L / 2, L / 2, -.02, .02, .08, .12, m, .004)); n = max(1, int(L / pas))
            for k in range(n + 1): libre(boite(-L / 2 + L * k / n - .012, -L / 2 + L * k / n + .012, -.012, .012, .0 if k in (0, n) else .12, h - .05, m))
def coussin(x, y, z, l=.45, h=.42, c='B86A3A', rot=0, inc=-.35, tex='Fabric036', ep=.13):
    """coussin gonflé, appuyé"""
    n = 9; V, F = [], []
    for s in (1, -1):
        for j in range(n):
            for i in range(n): u, v = i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1; g = (max(0, 1 - u ** 4) * max(0, 1 - v ** 4)) ** .55; k = 1 - .05 * (1 - abs(u) ** 2) * (abs(v) > .98) - .05 * (1 - abs(v) ** 2) * (abs(u) > .98); V.append((u * l / 2 * k, -s * ep / 2 * g, v * h / 2 * k))
    for s in range(2):
        for j in range(n - 1):
            for i in range(n - 1): a = s * n * n + j * n + i; F.append((a, a + 1, a + n + 1, a + n) if s == 0 else (a, a + n, a + n + 1, a + 1))
    return libre(objet(maillage('cs', V, F, mat(None, c, .9, tex=tex, t=.3), lisse=True), x, y, z + h / 2 * math.cos(inc), math.radians(rot), rx=inc))
def rideau_tissu(x0, x1, y, z0, z1, c, plis=9, amp=.045, tex='Fabric036', q=2):
    """rideau plissé suspendu, deux faces"""
    n = plis * 6; X = np.linspace(0, 1, n + 1); V, F = [], []
    for j in range(4): t = j / 3; V += [(x0 + (x1 - x0) * (u + .012 * math.sin(u * 40) * t), y + amp * (.5 + .5 * t) * math.sin(u * plis * 2 * math.pi) + .01 * math.sin(u * 23 + t * 3), z1 + (z0 - z1) * t) for u in X]
    for j in range(3): F += [(j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1) for i in range(n)]
    V2 = V + [(a, b + .004, d) for a, b, d in V]; m = len(V); F2 = F + [tuple(m + i for i in reversed(f)) for f in F]; return libre(objet(maillage('ri', V2, F2, mat(None, c, .92, tex=tex, t=.4), lisse=True), 0, 0, 0))
def ampoule(x, y, z, W=30, c='FFC98A', r=.03, fil=None, douille=True, e=14):
    """ampoule nue à filament au bout d'un fil"""
    libre(objet(forme(('amp2', r), lambda: tour([(0, -r * 1.7), (r * .8, -r * 1.2), (r, -r * .3), (r * .75, r * .7), (r * .4, r * 1.3)], mat('ampoule chaude', 'FFC27A', emet=e), 12)), x, y, z)); douille and libre(cyl(x, y, z + r * 1.2, z + r * 1.2 + .05, .016, LAITON(), 10)); fil and libre(cyl(x, y, z + r * 1.2 + .05, fil, .003, NOIR(), 5)); W and lampe(x, y, z - r * 2.2, W, c, r=r)
def affiche(x, y, z, l, h, im, face='fond', cadre='2A211A'): o = tableau(x, y, z, l, h, im, mat(None, cadre, .4) if cadre else None, face); return o
def etagere_murale(x, y, z, l, p, m, garni=None, h=.3, equerres=True):
    """planche contre le mur du fond (y), avec ce qu'il y a dessus"""
    libre(boite(x - l / 2, x + l / 2, y - p, y, z, z + .032, m, .004)); equerres and [libre(boite(x + s * (l / 2 - .12) - .012, x + s * (l / 2 - .12) + .012, y - p * .8, y, z - .14, z, FER())) for s in (-1, 1)]
    if garni:
        with ici(x, y): garni(-l / 2 + .04, l / 2 - .04, p, z + .033, h)
def nettoie(): vide(); BLOCS.clear(); R.seed(7); RND.seed(11)
