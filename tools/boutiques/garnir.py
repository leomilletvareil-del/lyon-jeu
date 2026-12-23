"""Ce qui remplit les meubles : livres, bouteilles, vêtements, pains… Repère local d'un meuble : dos au plan y = 0, face vers -y."""
from atelier import *
OBJ = lambda r=.55, **k: mat(None, r=r, objet=True, **k)
PAL = dict(livres='8C2F2B 24425C E8E0CC C98F2E 2F4F3A 5B2A3C D9D4C7 1E1E22 B8562F 6D8CA0 EFE9DA 43332A C9B27A'.split(), douces='E9DFD2 D7C2B0 B9A9A0 C9B7C4 A9B7B0 F0ECE4 8C9AA6 D8B4A6'.split(), sombres='1C1D22 2A2E38 3B3230 4A4B4D 23303A 5A4636 15161A 7A6A58'.split(), vives='C8372D E0A526 2B6CA3 3E8E5A E9E4D8 D9632E 7A3E86 F2C94C 1F2A44'.split(),
    mode='1B1C20 E8E2D6 A33B32 2F3E55 C9A87C 6B6F5A D9D9D6 7E2F3B B9C2C7 3F3A37'.split(), sante='F4F6F5 DCEBE6 5BA58C 2F7FB0 E9EEF2 8CC2B0 F1D9A6 D8604A'.split(), bois=['8A6238'])
pris = lambda p: R.choice(PAL[p] if isinstance(p, str) else p)

# ---------- formes ----------
_f = {}
def forme(nom, fab):
    if nom not in _f:
        av = set(bpy.data.objects); ici.pile.append(Matrix.Identity(4)); _f[nom] = fab(); ici.pile.pop()
        for o in [o for o in bpy.data.objects if o not in av]: bpy.data.objects.remove(o, do_unlink=True)   # gabarits de fabrication
    return _f[nom]
def bouteille(k=0):
    V = [mat('v0', '16281A', .12, vernis=.5), mat('v1', '2A1A0C', .12, vernis=.5), mat('v2', '90A070', .1, vernis=.5), mat('v3', '0C0E12', .15, vernis=.5)][k % 4]
    def f():
        P = [[(0, 0), (.036, 0), (.0375, .01), (.0375, .19), (.03, .225), (.0145, .255), (.0145, .30), (.0165, .30), (.0165, .315), (0, .315)], [(0, 0), (.040, 0), (.041, .01), (.041, .15), (.034, .19), (.015, .25), (.0145, .30), (.0165, .30), (.0165, .31), (0, .31)], [(0, 0), (.034, 0), (.035, .01), (.035, .16), (.026, .22), (.014, .28), (.0135, .33), (0, .335)], [(0, 0), (.045, 0), (.046, .01), (.046, .15), (.038, .175), (.016, .19), (.016, .235), (.02, .235), (.02, .26), (0, .26)]][k % 4]
        a = tour(P, V, 14); e = tour([(P[3][0] + .0006, P[3][1] * .30), (P[3][0] + .0006, P[3][1] * .82)], OBJ(.7), 14); c = tour([(P[-3][0] + .001, P[-3][1] - .03), (P[-3][0] + .001, P[-1][1]), (0, P[-1][1] + .001)], mat(None, ('6A1F22', 'B8963E', '1D1D1F', 'B08A5A')[k % 4], .35), 12)
        return fond([a, e, c])
    return forme(('bt', k % 4), f)
def fond(L):
    """soude des maillages en un seul (matières gardées)"""
    bm = bmesh.new(); mats = []; me = bpy.data.meshes.new('f')
    for d in L:
        n = len(bm.faces); idx = []
        for q in d.materials:
            if q not in mats: mats.append(q)
            idx.append(mats.index(q))
        bm.from_mesh(d); bm.faces.ensure_lookup_table()
        for f in bm.faces[n:]: f.material_index = idx[f.material_index]
    bm.to_mesh(me); bm.free()
    for q in mats: me.materials.append(q)
    return me
def bocal():
    return forme('bocal', lambda: fond([tour([(0, 0), (.038, 0), (.04, .008), (.04, .085), (.032, .1)], OBJ(.25, vernis=.6), 14), tour([(.036, .1), (.036, .118), (0, .118)], mat(None, 'C9A24A', .35, .6), 14)]))
def vetement(k='chemise', graine=0):
    """vêtement pendu : lofts aplatis et froissés, largeur en x, épaisseur en y, haut (cintre) en z = 0"""
    def f():
        g = np.random.default_rng(graine + 7); n = 28; V, F = [], []
        prof = dict(chemise=[(0, .07, .05), (.03, .13, .055), (.08, .20, .06), (.18, .225, .065), (.45, .23, .07), (.72, .24, .07)], robe=[(0, .06, .04), (.05, .13, .05), (.12, .18, .06), (.30, .17, .06), (.42, .165, .06), (.75, .23, .09), (1.1, .28, .11)], manteau=[(0, .08, .06), (.03, .16, .07), (.09, .23, .085), (.25, .245, .09), (.6, .25, .095), (1.05, .27, .10)], pantalon=[(0, .19, .03), (.05, .19, .035), (.3, .2, .04), (.7, .17, .035), (1.05, .15, .03)])[k]
        z = np.linspace(0, prof[-1][0], 22); a = np.interp(z, [p[0] for p in prof], [p[1] for p in prof]); b = np.interp(z, [p[0] for p in prof], [p[2] for p in prof]); ph = g.uniform(0, 6, 4); t = np.linspace(0, 2 * np.pi, n, endpoint=False)
        for i, zz in enumerate(z):
            pli = zz / z[-1]; r = 1 + pli * (.10 * np.sin(7 * t + ph[0]) + .07 * np.sin(11 * t + ph[1] + zz * 2)); V += [(a[i] * np.cos(q) * (1 + .03 * pli * math.sin(3 * q + ph[2])), b[i] * np.sin(q) * rr * .55, -zz) for q, rr in zip(t, r)]
        for i in range(len(z) - 1): F += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
        if k in ('chemise', 'manteau'):
            for s in (-1, 1):
                o = len(V); m = 10; L = .56 if k == 'chemise' else .62
                for i in range(12):
                    q = i / 11; cx, cz = s * (.19 + .055 * q + .02 * math.sin(q * 3)), -.06 - L * q; V += [(cx + (.055 - .012 * q) * math.cos(2 * math.pi * j / m), .03 * math.sin(2 * math.pi * j / m) + .012 * math.sin(q * 9 + ph[3]), cz) for j in range(m)]
                for i in range(11): F += [(o + i * m + j, o + i * m + (j + 1) % m, o + (i + 1) * m + (j + 1) % m, o + (i + 1) * m + j) for j in range(m)]
        return fond([maillage('v', V, F, OBJ(.9, tex='Fabric036', t=.35), lisse=True), tour([(.004, .0), (.004, .07)], mat(None, 'B0B2B4', .3, 1), 6)])
    return forme((k, graine), f)
def sac():
    def f():
        a = boite(-.16, .16, -.055, .055, 0, .22, OBJ(.45, tex='Leather009', t=.25), .02).data
        for v in a.vertices: v.co.z += .11; v.co.x *= 1 - .16 * v.co.z / .22; v.co.y *= 1 - .5 * v.co.z / .22
        t = tube([(-.08, 0, .21)] + [(.08 * math.cos(math.pi - q), 0, .21 + .13 * math.sin(q)) for q in np.linspace(.1, 3.04, 12)] + [(.08, 0, .21)], .006, OBJ(.45)); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); return fond([a, me])
    with ici_neutre(): return forme('sac', f)
class ici_neutre:
    def __enter__(s): ici.pile.append(Matrix.Identity(4))
    def __exit__(s, *a): ici.pile.pop()
def pull(): return forme('pull', lambda: _pull())
def _pull():
    with ici_neutre(): return petit(.30, .26, .045, OBJ(.95, tex='Fabric036', t=.3), .02)
def lunettes():
    def f():
        m = OBJ(.25, vernis=.6); L = []
        for s in (-1, 1): L.append([(s * .035 + .024 * math.cos(q), 0, .02 + .02 * math.sin(q)) for q in np.linspace(0, 2 * np.pi, 16)[:-1]])
        O = [tube(P, .0024, m, ferme=True) for P in L] + [tube([(-.011, 0, .025), (.011, 0, .025)], .002, m)] + [tube([(s * .059, 0, .026), (s * .062, .1, .02)], .0018, m) for s in (-1, 1)]
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); return fond([bpy.data.meshes.new_from_object(o.evaluated_get(dg)) for o in O])
    with ici_neutre(): return forme('lun', f)
def bouquet(k=0, haut=.45):
    """bouquet : tiges, feuilles et fleurs en petites boules et pétales"""
    def f():
        g = np.random.default_rng(k + 50); V, F, W, G = [], [], [], []; T = []
        for i in range(26):
            a, r = g.uniform(0, 6.28), .13 * math.sqrt(g.uniform()); h = haut * g.uniform(.75, 1.05); x, y = r * math.cos(a), r * math.sin(a); o = len(V); w = .003
            V += [(x * .2 - w, y * .2, 0), (x * .2 + w, y * .2, 0), (x + w, y, h), (x - w, y, h)]; F.append((o, o + 1, o + 2, o + 3)); T.append((x, y, h))
            for j in range(3): q = g.uniform(.3, .9); b = g.uniform(0, 6.28); o = len(V); px, py, pz = x * (.2 + .8 * q), y * (.2 + .8 * q), h * q; dx, dy = math.cos(b), math.sin(b); V += [(px, py, pz), (px + dx * .05 - dy * .018, py + dy * .05 + dx * .018, pz + .03), (px + dx * .11, py + dy * .11, pz + .015), (px + dx * .05 + dy * .018, py + dy * .05 - dx * .018, pz + .03)]; F.append((o, o + 1, o + 2, o + 3))
        for x, y, h in T:
            r = g.uniform(.022, .042)
            for c in range(3):
                for j in range(6): a = j * 1.047 + c * .5 + g.uniform(-.1, .1); o = len(W); q = r * (1 - .25 * c); u = .35 + .45 * c; dx, dy = math.cos(a), math.sin(a); W += [(x, y, h), (x + dx * q * .6 - dy * q * .4, y + dy * q * .6 + dx * q * .4, h + q * u * .6), (x + dx * q, y + dy * q, h + q * u), (x + dx * q * .6 + dy * q * .4, y + dy * q * .6 - dx * q * .4, h + q * u * .6)]; G.append((o, o + 1, o + 2, o + 3))
        return fond([maillage('t', V, F, mat(None, '3F6B34', .6)), maillage('p', W, G, OBJ(.6))])
    return forme(('bq', k, haut), f)
def plante(k=0, h=1.2, feuille=(.28, .10)):
    """plante verte en pot (feuilles courbes)"""
    def f():
        g = np.random.default_rng(k + 90); V, F = [], []
        for i in range(46):
            a, q = g.uniform(0, 6.28), g.uniform(.25, 1); b = np.array([.05 * math.cos(a), .05 * math.sin(a), h * .28 + h * .5 * q]); d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-math.sin(a), math.cos(a), 0]); L, w = feuille[0] * g.uniform(.7, 1.3), feuille[1] * g.uniform(.6, 1.2); up = g.uniform(.3, 1.1); o = len(V)
            for j in range(6): t = j / 5; c = b + d * L * t * (1.6 - up * .5) + np.array([0, 0, L * up * t - L * 1.1 * t * t]); e = w * .5 * math.sin(math.pi * min(1, t * .92 + .08)) + .003; V += [tuple(c - s * e), tuple(c + s * e)]
            for j in range(5): F.append((o + 2 * j, o + 2 * j + 1, o + 2 * j + 3, o + 2 * j + 2))
        return fond([maillage('f', V, F, mat(None, '3E6A32', .45, tex='Foliage001', t=.4), lisse=True), tour([(0, 0), (h * .11, 0), (h * .15, h * .3), (h * .135, h * .3), (h * .13, h * .27), (0, h * .27)], OBJ(.7), 20), tour([(.012, h * .25), (.01, h * .8)], mat(None, '6A5238', .9), 6)])
    return forme(('pl', k, h), f)

# ---------- remplissages d'étagère : f(x0, x1, prof, z, h) ----------
def livres(p='livres', plein=.95):
    def f(x0, x1, prof, z, h):
        x = x0
        while x < x1 - .03:
            if R.random() > plein: x += R.uniform(.03, .12); continue
            if R.random() < .06 and x1 - x > .2: w = R.uniform(.14, .19); objet(petit(round(w, 2), .02, .24, OBJ(.5), .002), x + w / 2, -prof + .06, z, c=pris(p), rx=-.15); x += w + .02; continue
            t = R.choice((.016, .022, .03, .038)); hh = min(h - .02, R.choice((.18, .205, .225, .25))); objet(petit(t, .15, hh, OBJ(.55), .002), x + t / 2, -prof + .11 + R.uniform(0, .02), z, c=pris(p)); x += t + .0015
    return f
def bouteilles(ks=(0, 1, 2), et='F0E8D4 E4D5B0 D9CDBA 7A1F24 1F2A30'.split(), pas=.088, rangs=2):
    def f(x0, x1, prof, z, h):
        x = x0 + .05; k = R.choice(ks); c = pris(et)
        while x < x1 - .04:
            if R.random() < .22: k = R.choice(ks); c = pris(et)
            for j in range(rangs):
                if R.random() < .97: objet(bouteille(k), x, -prof + .06 + j * .09, z, R.uniform(0, 6), min(1, (h - .02) / .34), c=c)
            x += pas
    return f
def boites(p='vives', l=(.06, .16), hh=(.08, .22), serie=4, pro=.12):
    def f(x0, x1, prof, z, h):
        x = x0 + .01
        while x < x1 - l[0]:
            w, q = round(R.uniform(*l), 2), round(min(h - .03, R.uniform(*hh)), 2); c = pris(p); m = OBJ(.45)
            for _ in range(R.randint(1, serie)):
                if x + w > x1: break
                n = max(1, min(3, int((h - .03) / q))) if R.random() < .5 else 1
                for j in range(n): objet(petit(w - .006, pro, q, m, .003), x + w / 2, -prof + pro / 2 + .015, z + j * q, c=c)
                x += w
            x += .012
    return f
def pulls(p='mode'):
    def f(x0, x1, prof, z, h):
        x = x0 + .18
        while x < x1 - .15:
            for j in range(R.randint(3, max(3, min(6, int(h / .05) - 1)))): objet(pull(), x + R.uniform(-.006, .006), -prof / 2, z + j * .045, R.uniform(-.02, .02), c=pris(p))
            x += .36
    return f
def sacs(p='mode', pas=.42):
    def f(x0, x1, prof, z, h):
        x = x0 + pas / 2
        while x < x1 - .1: objet(sac(), x, -prof / 2, z, R.uniform(-.2, .2), min(1, h / .38), c=pris(p)); x += pas
    return f
def chaussures(p='mode', pas=.34):
    def f(x0, x1, prof, z, h):
        x = x0 + .17
        while x < x1 - .1:
            k = 'o:photoscanned-female-ankle-boots-81ff2193' if h > .25 and R.random() < .5 else 'o:old-shoes-c100d8b9'; d = dim(k); s = .27 / max(d[0], d[1])
            if k.endswith('b9'): objet(chausse_teinte(), x, -prof / 2, z, math.radians(R.uniform(60, 110)), s * 1.05, c=pris(p))
            else: objet(modele(k), x, -prof / 2, z, math.radians(R.uniform(60, 120)), s)
            x += pas
    return f
def chausse_teinte():
    def f(): me = modele('o:old-shoes-c100d8b9').copy(); me.materials.clear(); me.materials.append(OBJ(.4, tex='Leather009', t=.2)); return me
    return forme('ch', f)
def bocaux(p='D8A13C 8C2F2B C9B27A 5C7A3A B8562F E8D9B0'.split()):
    def f(x0, x1, prof, z, h):
        x = x0 + .05; c = pris(p)
        while x < x1 - .04:
            if R.random() < .25: c = pris(p)
            for j in range(2): objet(bocal(), x, -prof + .06 + j * .09, z, c=c)
            x += .092
    return f
def series(cles, pas=.2, h=None, l=None, rot=(0, 360), haut=None):
    """suite d'objets téléchargés"""
    def f(x0, x1, prof, z, hh):
        x = x0 + pas / 2
        while x < x1 - pas * .3: pose(R.choice(cles), x + R.uniform(-.01, .01), -prof / 2 + R.uniform(-.02, .02), z, R.uniform(*rot), h=h, l=l); x += pas * R.uniform(.9, 1.15)
    return f
def melange(*F): return lambda *a: R.choice(F)(*a)
def rien(*a): pass

# ---------- meubles ----------
def etagere(w, h, prof=.3, n=5, m=None, garni=rien, z0=.08, dos=True, cote=.022, lum=None, joues=True):
    m = m or mat('chene', 'CDB48F', .5, tex='Wood066', t=1.2)
    if joues: boite(-w / 2, -w / 2 + cote, -prof, 0, 0, h, m); boite(w / 2 - cote, w / 2, -prof, 0, 0, h, m)
    if dos: boite(-w / 2, w / 2, -.012, 0, z0, h, m)
    pas = (h - z0) / n
    for i in range(n + 1): boite(-w / 2 + .002, w / 2 - .002, -prof, 0, z0 + i * pas - .012, z0 + i * pas + .012, m)
    if lum:
        for i in range(1, n + 1): boite(-w / 2 + .04, w / 2 - .04, -prof + .02, -prof + .035, z0 + i * pas - .02, z0 + i * pas - .013, mat(None, lum, emet=12))
    for i in range(n):
        g = garni[i % len(garni)] if isinstance(garni, (list, tuple)) else garni; g(-w / 2 + cote + .005, w / 2 - cote - .005, prof, z0 + i * pas + .013, pas - .03)
def tringle(l, h=1.75, genre=('chemise',), p='mode', pas=.045, m=None, pied=True):
    """portant de longueur l selon x, vêtements serrés"""
    m = m or mat('acier', 'B9BBBD', .25, 1)
    tube([(-l / 2, 0, h), (l / 2, 0, h)], .013, m)
    if pied:
        for s in (-1, 1): tube([(s * l / 2, 0, h), (s * l / 2, 0, .03)], .013, m); tube([(s * l / 2, -.25, .02), (s * l / 2, .25, .02)], .013, m)
    x = -l / 2 + .06; c = pris(p); g = R.choice(genre)
    while x < l / 2 - .05:
        if R.random() < .3: c = pris(p); g = R.choice(genre)
        objet(vetement(g, R.randint(0, 3)), x, 0, h - .07, math.pi / 2 + R.uniform(-.13, .13), c=c); x += pas * R.uniform(.8, 1.5)
def table_mise(x, y, table, chaises, n=2, nappe=None, couvert=True, rot=0, h_ch=.86, bougie=True):
    y = 1.32 + (y - .95) * .93   # le dossier du premier rang ne doit pas traverser la vitrine
    with ici(x, y, rot):
        d = dim(table); pose(table, 0, 0); z = d[2]; lx, ly = d[0] / 2, d[1] / 2
        if nappe:
            boite(-lx - .02, lx + .02, -ly - .02, ly + .02, z, z + .006, nappe); q = maillage('n', *drape(lx + .02, ly + .02, .2), nappe, lisse=True); objet(q, 0, 0, z + .004); z += .007
        for k in range(n):
            s = 1 if k == 0 else -1; L = [(0, s)] if n <= 2 else [(0, 1), (0, -1), (1, 0), (-1, 0)][k:k + 1]
            for ax, ay in L: pose(chaises, ax * (lx + .28), ay * (ly + .28), rot=(0 if ay > 0 else 180) if ay else (-90 if ax > 0 else 90), h=h_ch)
            if couvert and n <= 2: pose('Dinner Plate/1', 0, s * (ly - .15), z, l=.24); pose('Wine Glass/1', .14, s * (ly - .28), z, h=.19); boite(-.16, -.145, s * (ly - .15) - .1, s * (ly - .15) + .1, z, z + .004, mat('inox', 'C8CACC', .2, 1)); objet(petit(.09, .16, .012, mat('serviette', 'EDE8DC', .95), .005), .19, s * (ly - .14), z)
        if bougie: cyl(.0, .0, z, z + .07, .028, mat(None, 'FFB45C', .3, emet=1.5), 12)
def drape(a, b, h):
    """pan de nappe qui tombe, plis aux coins"""
    P = []; n = 14
    for (x0, y0, x1, y1) in ((-a, -b, a, -b), (a, -b, a, b), (a, b, -a, b), (-a, b, -a, -b)): P += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n)]
    N = len(P); V = []; 
    for j in range(5):
        t = j / 4
        for i, (x, y) in enumerate(P): coin = abs(((i % n) / n) - .5) * 2; e = 1 + t * (.03 + .07 * coin ** 6 + .015 * math.sin(i * 1.7)); V.append((x * e, y * e, -h * t * (1 + .25 * coin ** 8)))
    return V, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(4) for i in range(N)]
def suspension(x, y, z=2.2, W=35, cle='Pendant Light/1', c='FFD3A0', H=3.2):
    d = dim(cle); s = (H - z) / d[2]; s = min(max(s, .7), 1.3); objet(modele(cle), x, y, H - d[2] * s, 0, s); objet(forme('amp', lambda: tour([(0, -.05), (.035, -.03), (.045, 0), (.035, .03), (0, .05)], mat('ampoule', 'FFD9A0', emet=25), 12)), x, y, H - d[2] * s + .03); lampe(x, y, H - d[2] * s - .06, W, c)
def rail_spots(x, y0, y1, n=4, W=45, vise=(0, 0), H=3.2, c='FFE6C8'):
    boite(x - .015, x + .015, y0, y1, H - .1, H - .075, mat('noir', '18181A', .4))
    for k in range(n): y = y0 + (y1 - y0) * (k + .5) / n; cyl(x, y, H - .22, H - .1, .035, mat('noir', '18181A', .4), 12); cyl(x, y, H - .225, H - .219, .028, mat(None, 'FFE9CC', emet=40), 12); spot(x, y, H - .23, (x + vise[0], y + vise[1], 1), W, c)
def encastres(H=3.2, D=5.5, nx=2, ny=3, W=22, c='FFE8CC'):
    for i in range(nx):
        for j in range(ny): x, y = -2.5 + 5 * (i + .5) / nx, D * (j + .5) / ny; cyl(x, y, H - .012, H - .004, .06, mat(None, 'FFF0DC', emet=30), 16); spot(x, y, H - .03, (x, y, 0), W * 3.2, c, 120)
def paves_led(H=3.2, D=5.5, nx=2, ny=3, W=30, c='F4F6FF'):
    for i in range(nx):
        for j in range(ny): x, y = -2.5 + 5 * (i + .5) / nx, D * (j + .5) / ny; boite(x - .3, x + .3, y - .3, y + .3, H - .02, H - .006, mat(None, c, emet=6)); lampe(x, y, H - .05, W, c, l=(.6, .6))
