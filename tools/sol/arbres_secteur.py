"""Arbres d'un secteur : inventaire de la Métropole (essence, hauteur, couronne), plan topographique (places exactes), OpenStreetMap, arbres mesurés au laser (équipe LASER) ; à défaut de laser, couronnes vues sur la photo.
usage : arbres_secteur.py I_J …  -> public/ville/sol/v_I_J.pk   ;  arbres_secteur.py --loin  -> public/ville/sol/vl_A_B.pk (silhouettes de toute la ville)
  meta json {familles, n, haies: [[h, l, [x, z, …]]]} ; inst uint8 (n, 10) : x u16, z u16 (cm depuis le coin nord-ouest), famille, hauteur (0,2 m), rayon de couronne (0,1 m), cap, variante, base de couronne (0,1 m)"""
import sys, os, pickle, math, json, time, zlib, collections, glob, re
import lieux
import numpy as np, cv2, shapely
from shapely.geometry import Polygon, Point, LineString, box
from scipy.spatial import cKDTree
from plan import EQ, SRC, X0, Z0, C, Source, polys, U, nombre, dehors, AUTO, base, est_pont
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); import paquet
H = lambda *a: zlib.crc32(repr(a).encode()) / 2**32
FAM = ['platane', 'tilleul', 'marronnier', 'erable', 'chene', 'micocoulier', 'sophora', 'fruitier', 'colonne', 'peuplier', 'cedre', 'pin', 'cypres', 'bouleau', 'saule', 'magnolia', 'ginkgo', 'jeune']; IF = {f: i for i, f in enumerate(FAM)}
GENRE = {'platanus': 'platane', 'tilia': 'tilleul', 'aesculus': 'marronnier', 'acer': 'erable', 'liquidambar': 'erable', 'liriodendron': 'erable', 'quercus': 'chene', 'juglans': 'chene', 'fagus': 'chene', 'castanea': 'chene', 'pterocarya': 'chene', 'celtis': 'micocoulier', 'ulmus': 'micocoulier', 'zelkova': 'micocoulier', 'morus': 'micocoulier', 'ostrya': 'tilleul', 'corylus': 'tilleul', 'carpinus': 'tilleul', 'alnus': 'colonne', 'parrotia': 'tilleul', 'sophora': 'sophora', 'styphnolobium': 'sophora', 'robinia': 'sophora', 'gleditsia': 'sophora', 'albizia': 'sophora', 'albizzia': 'sophora', 'fraxinus': 'sophora', 'melia': 'sophora', 'ailanthus': 'sophora', 'koelreuteria': 'sophora', 'paulownia': 'marronnier', 'catalpa': 'marronnier', 'prunus': 'fruitier', 'malus': 'fruitier', 'cercis': 'fruitier', 'lagerstroemia': 'fruitier', 'amelanchier': 'fruitier', 'crataegus': 'fruitier', 'cornus': 'fruitier', 'olea': 'fruitier', 'evodia': 'fruitier', 'pirus': 'colonne', 'pyrus': 'colonne', 'ginkgo': 'ginkgo', 'populus': 'peuplier', 'cedrus': 'cedre', 'picea': 'cedre', 'abies': 'cedre', 'sequoiadendron': 'cedre', 'metasequoia': 'cypres', 'taxodium': 'cypres', 'cupressus': 'cypres', 'cupressocyparis': 'cypres', 'thuja': 'cypres', 'taxus': 'cypres', 'pinus': 'pin', 'betula': 'bouleau', 'salix': 'saule', 'magnolia': 'magnolia', 'ilex': 'magnolia', 'ligustrum': 'magnolia'}
MOTS = [('platan', 'platane'), ('tilleul', 'tilleul'), ('marron', 'marronnier'), ('érable', 'erable'), ('chêne', 'chene'), ('micocoul', 'micocoulier'), ('cèdre', 'cedre'), ('cyprès', 'cypres'), ('pin ', 'pin'), ('peuplier', 'peuplier'), ('bouleau', 'bouleau'), ('saule', 'saule'), ('cerisier', 'fruitier'), ('prunus', 'fruitier')]
DIM = {'platane': (17, 5.6), 'tilleul': (10, 3.1), 'marronnier': (11, 4.0), 'erable': (9, 3.2), 'chene': (11, 4.2), 'micocoulier': (10, 3.8), 'sophora': (10, 3.8), 'fruitier': (5.5, 2.1), 'colonne': (8, 1.6), 'peuplier': (18, 2.4), 'cedre': (15, 5.0), 'pin': (11, 3.2), 'cypres': (9, 1.3), 'bouleau': (10, 2.6), 'saule': (9, 4.0), 'magnolia': (6, 2.0), 'ginkgo': (9, 2.0), 'jeune': (4.8, 1.2)}
def famille(p):
    g = (p.get('genre') or p.get('genus') or (p.get('species') or p.get('taxon') or '').split(' ')[0] or '').lower().strip()
    if g in GENRE: f = GENRE[g]
    else: t = ' '.join(str(p.get(k, '')) for k in ('genus:fr', 'species:fr', 'essencefrancais', 'essence', 'taxon:fr')).lower(); f = next((f for m, f in MOTS if m in t), None)
    e = str(p.get('espece') or p.get('species') or '').lower(); v = str(p.get('variete') or '').lower() + str(p.get('essencefrancais') or '').lower()
    if f == 'magnolia' and 'grandiflora' not in e + v: f = 'fruitier'          # les magnolias de Chine perdent leurs feuilles : petit arbre clair, pas la boule persistante
    if f == 'peuplier' and ('alba' in e or 'tremula' in e or 'blanc' in v): f = 'micocoulier'
    if f in ('chene', 'erable', 'tilleul') and ('fastig' in v or 'colonn' in v or 'columnar' in v or 'pyramid' in v): f = 'colonne'
    return f
def secteur(I, J):
    t0 = time.time(); S = Source(I, J); P = pickle.load(open(f'{EQ}plan/{I}_{J}.pkl', 'rb')); R, B = P['R'], P['B']; x0, z0 = X0 + I * C, Z0 + J * C; A = []; eau = U([g for c, m, t, g in P['classes'] if c in ('eau', 'bassin')]); [shapely.prepare(g) for g in (R, B, eau)]; REL = collections.Counter(); fos = U(P['fosses']).buffer(.3) if P['fosses'] else Polygon(); shapely.prepare(fos); n = collections.Counter()
    # A : [x, z, famille, hauteur, rayon, base de couronne, source]
    pc = S.P.get('arbre', (np.zeros((0, 3)), np.zeros(0, int))); Tp = cKDTree(pc[0][:, :2]) if len(pc[0]) else None; pris = set()
    for p, k, g, a in S.of.get('arbres', []):
        if (p.get('genre') or '') in ('Souche', 'Emplacement libre') or p.get('architecture') == 'Sans arbre': continue
        x, z = a[0][0]; REL['inventaire'] += x0 <= x < x0 + C and z0 <= z < z0 + C; h, d, ht = nombre(p.get('hauteurtotale_m')) or 0, nombre(p.get('diametrecouronne_m')) or 0, nombre(p.get('hauteurfut_m')) or 0; f = famille(p) or 'erable'; an = nombre(p.get('anneeplantation')) or 0
        if Tp is not None:
            e, i = Tp.query([x, z])
            if e < 2.6 and i not in pris: pris.add(i); x, z = pc[0][i, :2]
        if an >= 2021 or 0 < h < 4.5: f = 'jeune' if f not in ('fruitier', 'cypres', 'magnolia', 'cedre', 'pin') else f
        H0, r0 = DIM[f]; u = H(round(x, 1), round(z, 1)); h = h or H0 * (.8 + .4 * u); r = d / 2 or r0 * (.8 + .4 * u); A.append([x, z, IF[f], h, r, ht or h * .28, 0]); n['inventaire'] += 1
    T = lambda: cKDTree(np.array([a[:2] for a in A])) if A else None; t = T()
    def voisin(x, z):
        """essence de l'arbre connu le plus proche : un alignement est d'une seule essence"""
        if t is None: return None
        d, i = t.query([x, z]); return A[i] if d < 28 and i < len(A) else None
    aj = []; REL['plan'] = int(sum(x0 <= x < x0 + C and z0 <= z < z0 + C for x, z, y in pc[0]))
    for i, ((x, z, y), a) in enumerate(zip(*pc)):
        if i in pris or t is not None and t.query([x, z])[0] < 1.6: continue
        v = voisin(x, z); u = H(round(float(x), 1), round(float(z), 1)); f = 'cedre' if a == 1 and u < .5 else 'pin' if a == 1 else FAM[v[2]] if v else ['erable', 'tilleul', 'micocoulier', 'sophora'][int(u * 3.99)]; H0, r0 = (v[3], v[4]) if v and a == 0 else DIM[f]; aj.append([float(x), float(z), IF[f], H0 * (.8 + .35 * u), r0 * (.8 + .35 * u), H0 * .27, 1]); n['plan'] += 1
    A += aj; t = T(); aj = []
    for p, k, g, a in S.osm:
        if k == 'P' and p.get('natural') == 'tree' and dehors(p):
            x, z = a[0][0]; REL['osm'] += x0 <= x < x0 + C and z0 <= z < z0 + C
            if t is not None and t.query([x, z])[0] < 2.4: continue
            f = famille(p) or (lambda v: FAM[v[2]] if v else ['erable', 'tilleul', 'chene', 'micocoulier'][int(H(round(x, 1)) * 3.99)])(voisin(x, z)); f = 'cedre' if p.get('leaf_type') == 'needleleaved' and f not in ('pin', 'cypres', 'cedre') else f; H0, r0 = DIM[f]; u = H(round(x, 1), round(z, 1)); h = nombre(p.get('height')) or nombre(p.get('est_height')) or H0 * (.75 + .45 * u); d = nombre(p.get('diameter_crown')); aj.append([x, z, IF[f], h, d / 2 if d else r0 * (h / H0) ** .8, h * .27, 2]); n['osm'] += 1
        elif k == 'L' and p.get('natural') == 'tree_row':
            for l in a:
                g = LineString(l)
                for s in np.arange(3, g.length, 7.5):
                    q = g.interpolate(s)
                    if t is None or t.query([q.x, q.y])[0] > 4.5: f = famille(p) or 'platane'; H0, r0 = DIM[f]; u = H(round(q.x, 1)); aj.append([q.x, q.y, IF[f], H0 * (.8 + .3 * u), r0 * (.8 + .3 * u), H0 * .27, 2]); n['rangée'] += 1
    A += aj
    # laser : vraies hauteurs des arbres connus, et tous les autres (bois, cours, jardins)
    f = f'/home/claude/raw/laser/arbres/{I}_{J}.npz'; t = T(); laser = os.path.exists(f)
    if laser:
        d = np.load(f); L = np.stack([d['x'], d['z'], d['h'], d['r'], d['hb'], d['esp'], d['src']], 1).astype(float); aj = []; ESP = json.load(open('/home/claude/raw/laser/arbres/especes.json')); vus = set()
        for x, z, h, r, hb, es, so in L:
            e, i = t.query([x, z]) if t is not None else (9e9, -1)
            if e < max(1.8, min(3.5, r * .6)): A[i][3] = max(h, 2.); A[i][4] = max(r, .5); A[i][5] = hb; vus.add(int(i)); continue
            if h < 2.6: continue
            q = ESP[int(es)] if 0 <= es < len(ESP) else {}; la = (q.get('latin') or '').split(' '); f = famille(dict(genre=la[0], espece=' '.join(la[1:]), variete=q.get('nom', ''))) if q else None; u = H(round(x, 1), round(z, 1)); f = f or ('cypres' if r < h * .16 and h > 6 else 'jeune' if h < 5 and r < 1.6 else ['chene', 'erable', 'micocoulier', 'tilleul', 'sophora'][int(H(z, x) * 4.99)]); f = 'jeune' if h < 4.5 and f not in ('fruitier', 'cypres', 'magnolia', 'cedre', 'pin') else f; aj.append([x, z, IF[f], h, max(r, .6), hb, 3]); n['laser'] += 1
        n['disparus'] = sum(a[6] in (1, 2) and k not in vus for k, a in enumerate(A)); A = [a for k, a in enumerate(A) if a[6] not in (1, 2) or k in vus] + aj      # le laser de 2023 fait foi : un arbre du plan ou d'OpenStreetMap qu'il ne voit plus a été abattu
    elif 0 <= I < 5 and 0 <= J < 6:                                          # centre, en attendant le laser : couronnes relevées sur la photo de 2018
        d = paquet.lit(RAC + '/public/ville/sol/arbres.pk') if os.path.exists(RAC + '/public/ville/sol/arbres.pk') else None
        if d:
            q = np.frombuffer(d['pos'], np.float32).reshape(-1, 3); w = np.frombuffer(d['div'], np.uint8).reshape(-1, 4); k = (q[:, 0] >= x0) & (q[:, 0] < x0 + C) & (q[:, 2] >= z0) & (q[:, 2] < z0 + C); V = {0: 'platane', 1: 'platane', 2: 'platane', 3: 'tilleul', 4: 'tilleul', 5: 'marronnier', 6: 'chene', 7: 'erable', 8: 'jeune'}; HT = [19, 16.5, 13, 13, 9, 12, 14, 10, 5.6]; vg = U([g for c, m, _, g in P['classes'] if c in ('vert', 'bois', 'cour', 'jeu', 'allee')]); shapely.prepare(vg); aj = []
            for (x, y, z), (m, e, r, _) in zip(q[k], w[k]):
                if t is not None and t.query([x, z])[0] < 4.2 or not shapely.contains_xy(vg, x, z): continue
                u = H(round(float(x), 1)); f = V[int(m)]; f = ['chene', 'erable', 'micocoulier', 'sophora', 'cedre'][min(4, int(u * 4.3))] if m in (6, 7, 3) else f; h = HT[int(m)] * e / 100; aj.append([float(x), float(z), IF[f], h, DIM[f][1] * h / DIM[f][0], h * .25, 3]); n['photo'] += 1
            A += aj
    o = []; EXC = lieux.exclus(); shapely.prepare(EXC)
    for a in A:                                                              # jamais dans un mur, dans l'eau ni sur la chaussée
        x, z = a[:2]
        if not (x0 <= x < x0 + C and z0 <= z < z0 + C) or shapely.contains_xy(B, x, z) or shapely.contains_xy(eau, x, z) or shapely.contains_xy(EXC, x, z): continue
        if shapely.contains_xy(R, x, z) and not (not fos.is_empty and shapely.contains_xy(fos, x, z)) and a[6] >= 2: continue
        o.append(a)
    hai = []
    for p, k, g, a in S.osm:
        if p.get('barrier') == 'hedge' and k in 'LA' and dehors(p):
            for l in a: q = np.asarray(shapely.simplify(LineString(l), .2).coords); hai.append([round(min(nombre(p.get('height')) or 1.3, 2.6), 2), .8, q])
    for l, t_ in S.L.get('habl', []):
        if t_ == 6 and len(l) > 1 and LineString(l[:, :2]).length > 2: q = np.asarray(shapely.simplify(LineString(l[:, :2]), .15).coords); hai.append([1.2, .7, q])
    if laser:                                                                 # haies et buissons mesurés
        for x0_, z0_, x1_, z1_, l, h, y in d['ha']: hai.append([round(min(float(h), 3.2), 2), round(min(max(float(l), .4), 3.), 2), np.array([[x0_, z0_], [x1_, z1_]], float)])
        for x, z, y, h, r in d['bu']: hai.append([round(min(float(h), 2.6), 2), round(min(float(r) * 1.5, 2.4), 2), np.array([[x - r * .5, z], [x + r * .5, z]], float)])
    hs = []; Th = None
    for h, l, q in hai:                                                      # une haie appartient au secteur de son milieu ; pas de doublon
        m = q.mean(0)
        if not (x0 <= m[0] < x0 + C and z0 <= m[1] < z0 + C) or any(np.hypot(*(m - c)) < 1.2 for c in (Th or [])) or shapely.contains_xy(R, *m): continue
        Th = (Th or []) + [m]; hs.append([h, l, [round(float(v), 2) for v in q.ravel()]])
    o.sort(key=lambda a: (a[2], a[0])); D = np.zeros((len(o), 10), np.uint8); c = lambda v: int(min(255, max(0, round(v))))
    for i, (x, z, f, h, r, hb, _) in enumerate(o): D[i, :4] = np.frombuffer(np.array([min(65535, round((x - x0) * 100)), min(65535, round((z - z0) * 100))], np.uint16).tobytes(), np.uint8); D[i, 4:] = f, c(h * 5), c(r * 10), c(H(z, x) * 255), c(H(x, 7) * 255), c(hb * 10)
    f = RAC + f'/public/ville/sol/v_{I}_{J}.pk'; paquet.ecrit(f + '.tmp', {'meta': (dict(familles=FAM, n=len(o), haies=hs, compte=dict(releves={k: int(v) for k, v in REL.items()}, poses=dict(collections.Counter(['inventaire', 'plan', 'osm', 'laser'][int(a[6])] for a in o)))), 'json.gz'), 'inst': (D, 'bin.gz')}); os.replace(f + '.tmp', f); print(I, J, len(o), 'arbres', dict(n), 'laser' if laser else '', dict(collections.Counter(FAM[a[2]] for a in o).most_common(8)), len(hs), 'haies', round(time.time() - t0, 1), 's', os.path.getsize(f) // 1024, 'Ko', flush=True)
def loin():
    """silhouettes par blocs de 2 048 m : vl_A_B.pk, xz uint16 (n, 2) en 1/32 m depuis le coin, div uint8 (n, 3) famille, hauteur (0,2 m), rayon (0,1 m) ; arbres de plus de 4,5 m"""
    L = collections.defaultdict(list); t = 0
    for f in glob.glob(RAC + '/public/ville/sol/v_*.pk'):
        I, J = map(int, re.match(r'v_(-?\d+)_(-?\d+)', os.path.basename(f)).groups()); d = np.frombuffer(paquet.lit(f)['inst'], np.uint8).reshape(-1, 10); d = d[d[:, 5] > 22]; xy = d[:, :4].copy().view(np.uint16).reshape(-1, 2) / 100.; A, B = I // 4, J // 4; L[A, B].append(np.c_[(I - 4 * A) * C + xy[:, 0], (J - 4 * B) * C + xy[:, 1], d[:, 4:7]])
    for (A, B), l in L.items():
        a = np.concatenate(l); q = np.minimum(np.round(a[:, :2] * 32), 65535).astype(np.uint16); o = np.lexsort((q[:, 0] // 2048, q[:, 1] // 2048)); f = f'{RAC}/public/ville/sol/vl_{A}_{B}.pk'; paquet.ecrit(f + '.tmp', {'meta': (dict(n=len(a)), 'json'), 'xz': (q[o], 'bin.gz'), 'div': (a[o, 2:].astype(np.uint8), 'bin.gz')}); os.replace(f + '.tmp', f); t += len(a)
    print(t, 'arbres', len(L), 'blocs')
if __name__ == '__main__':
    if sys.argv[1:] == ['--loin']: loin()
    else:
        for a in sys.argv[1:]: secteur(*map(int, a.split('_')))
