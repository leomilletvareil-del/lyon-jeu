"""Immeubles construits depuis 2018 : bâti du laser 2023 que la maquette ne connaît pas (ou dont le volume a changé), découpé par les emprises d'OpenStreetMap et par paliers de hauteur.
usage : par suite.py (après toits.py) ; essai : neufs.py I,J …
Sorties : /home/claude/raw/laser/neufs/I_J.pkl, même forme que les maquettes lues par tools/ville/gml.py : [{id, genre: 'Building', attrs, surfs: [{t: 'R'|'W', rings: [(n,3) x, altitude NGF, z], tex: None, uv: None}]}]
         /home/claude/raw/laser/neufs/I_J.json : { neufs: [{id, x, z, h, aire, nom, osm}], demolis: [identifiants de la maquette à retirer] }"""
import pickle, cv2, shapely, time
from scipy import ndimage as ndi
from shapely.geometry import Polygon, box
from commun import *
import dalles as DA, batis, toits
D = LAS + 'neufs/'; MG = 24
def osm_batis(I, J):
    """bâtiments d'OpenStreetMap autour d'un secteur ; rangés une fois pour toutes dans osm/batis/"""
    import osm; d = LAS + 'osm/batis/'
    if not os.path.exists(d + 'fini'):
        os.makedirs(d, exist_ok=True); S = {}; cles = ('building', 'name', 'addr:housenumber', 'addr:street', 'building:levels', '_id')
        for p, g in osm.lit('batis'):
            if 'Poly' not in g.geom_type or p.get('building') in (None, 'no', 'roof', 'demolished', 'ruins') or p.get('location') == 'underground' or g.area <= 25: continue
            c = g.representative_point(); S.setdefault(secteur(c.x, c.y), []).append(({k: p[k] for k in cles if k in p}, g))
        for (i, j), L in S.items(): pickle.dump(L, open(d + f'{i}_{j}.pkl', 'wb'), 5)
        open(d + 'fini', 'w').write(str(len(S)))
    return [q for i in range(I - 1, I + 2) for j in range(J - 1, J + 2) if os.path.exists(d + f'{i}_{j}.pkl') for q in pickle.load(open(d + f'{i}_{j}.pkl', 'rb'))]
def raster(g, x0, z0, n, pas):
    """(fenêtre, masque) : la polygone n'est dessinée que dans son rectangle"""
    b = g.bounds; i0, j0 = max(0, int((b[0] - x0) / pas) - 2), max(0, int((b[1] - z0) / pas) - 2); i1, j1 = min(n, int((b[2] - x0) / pas) + 3), min(n, int((b[3] - z0) / pas) + 3)
    return None if i1 <= i0 or j1 <= j0 else ((slice(j0, j1), slice(i0, i1)), masque(g, x0 + i0 * pas, z0 + j0 * pas, i1 - i0, j1 - j0, pas) > 0)
def contour(m, i0, j0, x0, z0):
    """tache -> polygones simplifiés, angles redressés sur la direction dominante"""
    m = cv2.copyMakeBorder(m.astype(np.uint8), 2, 2, 2, 2, cv2.BORDER_CONSTANT); C, H = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    for c, h in zip(C, H[0] if H is not None else []):
        if h[3] >= 0 or len(c) < 12: continue
        r, a = cv2.minAreaRect(c)[1:]; q = c[:, 0].astype(float); t = math.radians(a); R = np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]]); u = cv2.approxPolyDP((q @ R.T).astype(np.float32)[:, None], 3.2, True)[:, 0].astype(float)
        for k in range(len(u)):                                             # côtés presque droits : alignés
            v = (k + 1) % len(u); d = u[v] - u[k]
            if abs(d[0]) < .14 * abs(d[1]): u[k, 0] = u[v, 0] = (u[k, 0] + u[v, 0]) / 2
            elif abs(d[1]) < .14 * abs(d[0]): u[k, 1] = u[v, 1] = (u[k, 1] + u[v, 1]) / 2
        p = u @ R; p = np.stack([x0 + (i0 + p[:, 0] - 2) * .25, z0 + (j0 + p[:, 1] - 2) * .25], 1)
        if len(p) < 3: continue
        g = Polygon(p).buffer(0)
        for g in polys(g):
            if g.area > 8: out.append(Polygon(g.exterior))
    return out
def prismes(m, Z, i0, j0, x0, z0):
    """découpe une emprise en paliers de hauteur : [(polygone, altitude)]"""
    z = Z.copy(); z[~m] = np.nan; v = z[np.isfinite(z)]
    if len(v) < 60: return []
    h = np.histogram(v, np.arange(v.min() - 1, v.max() + 2, 1.))[0].astype(float); h = np.convolve(h, [1, 2, 1], 'same') / 4; e0 = v.min() - 1; P = [i for i in range(1, len(h) - 1) if h[i] >= h[i - 1] and h[i] > h[i + 1] and h[i] > .05 * len(v)]; pics = []
    for i in sorted(P, key=lambda i: -h[i]):
        if all(abs(i - j) > 2.6 for j in pics): pics.append(i)
    if not pics: pics = [int(np.argmax(h))]
    niv = [float(np.median(v[np.abs(v - e0 - i - .5) < 1.6])) for i in pics[:14]]
    for _ in range(10):                                                      # toits étagés ou inclinés (tours) : aucun palier ne domine, on ajoute des niveaux tant qu'il reste 25 m2 à plus de 5 m de tous les autres
        r = v[np.abs(v[:, None] - np.array(niv)[None]).min(1) > 5] if len(niv) else v
        if len(r) < 400: break
        g, b = np.histogram(r, np.arange(r.min(), r.max() + 5, 4.)); i = int(g.argmax()); w = r[(r >= b[i]) & (r < b[i + 1])]
        if len(w) < 160: break
        niv.append(float(np.median(w)))
    niv = np.array(sorted(niv)); f = ndi.median_filter(np.where(np.isfinite(z), z, np.nanmedian(v)), 5); q = np.abs(f[..., None] - niv).argmin(-1); q[~m] = -1; out = []; k = np.ones((7, 7), np.uint8)
    for a in range(len(niv)):                                                # du plus bas au plus haut : chaque palier porte ceux du dessus
        w = cv2.morphologyEx(cv2.morphologyEx((q >= a).astype(np.uint8), cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k)
        for g in contour(w, i0, j0, x0, z0):
            if g.area > (30 if a == 0 else 14): out.append((g, float(niv[a]), a))
    return out
def surfaces(P, y0):
    """prismes empilés -> toits et murs (altitudes NGF)"""
    S = []; f = lambda r, y: np.array([(x, y + Y0, z) for x, z in r])
    for g, y, a in P:
        g = shapely.geometry.polygon.orient(g); r = list(g.exterior.coords); dessous = max([y0] + [w for q, w, b in P if b < a and w < y and q.intersection(g).area > .5 * g.area]); haut = shapely.union_all([q for q, w, b in P if w > y + .5 and b > a]) if a < max(b for _, _, b in P) else None
        t = g.difference(haut) if haut is not None else g
        for q in polys(t):
            if q.area > .5: S.append(dict(t='R', rings=[f(q.exterior.coords, y)] + [f(i.coords, y) for i in q.interiors], tex=None, uv=None))
        for (xa, za), (xb, zb) in zip(r[:-1], r[1:]):
            if math.hypot(xb - xa, zb - za) > .05: S.append(dict(t='W', rings=[np.array([(xa, dessous + Y0, za), (xb, dessous + Y0, zb), (xb, y + Y0, zb), (xa, y + Y0, za), (xa, dessous + Y0, za)])], tex=None, uv=None))
    return S
def calcule(I, J):
    ox, oz = origine(I, J); x0, z0 = ox - MG, oz - MG; F = DA.fenetre(x0, z0, COTE + 2 * MG, ('bati', 'sol'))
    if F is None: return None
    Z = np.where(F['bati'] == DA.RIEN, np.nan, F['bati'] * .04).astype(np.float32); n = Z.shape[0]; s = F['sol']; v = s == DA.RIEN; from_ = ndi.distance_transform_edt(v, return_distances=False, return_indices=True); sol = np.repeat(np.repeat((s[tuple(from_)] / 100.).astype(np.float32), 2, 0), 2, 1)[:n, :n]
    f = toits.D + f'{I}_{J}.json'; T = json.load(open(f)) if os.path.exists(f) else {}; V = []; dem = []
    for a in range(-1, 2):
        for b in range(-1, 2):
            g = toits.D + f'{I + a}_{J + b}.json'; t = T if (a, b) == (0, 0) else json.load(open(g)) if os.path.exists(g) else {}
            for q in batis.lit(I + a, J + b):
                e = t.get(q['id'], {}); fini = 'demoli' in e or 'refait' in e
                if fini and (a, b) == (0, 0): dem.append(q['id'])
                if not fini and q['e'].intersects(box(x0, z0, x0 + n / 4, z0 + n / 4)): V.append(q['e'].buffer(1.2))
    vieux = masque(shapely.GeometryCollection(V), x0, z0, n, n, .25); h = Z - sol; m = (np.isfinite(Z) & (h > 2.6) & (vieux == 0)).astype(np.uint8); m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)) > 0; pris = np.zeros((n, n), bool); O, R = [], []
    def ajoute(g, m_, nom, p):
        j, i = np.nonzero(m_); 
        if len(j) < 400: return
        a, b, c, d = max(j.min() - 2, 0), j.max() + 3, max(i.min() - 2, 0), i.max() + 3; P = prismes(m_[a:b, c:d], Z[a:b, c:d], c, a, x0, z0)
        if not P: return
        c0 = shapely.union_all([q for q, _, _ in P]).representative_point()
        if not (ox <= c0.x < ox + COTE and oz <= c0.y < oz + COTE): return
        y0 = float(np.percentile(sol[m_], 10)) - .3; haut = max(y for _, y, _ in P); id_ = f'N{I}_{J}_{len(O)}' if not p else 'N' + p['_id']; S = surfaces(P, y0); aire = float(m_.sum() / 16)
        O.append(dict(id=id_, genre='Building', attrs={'BUILDINGID': id_, 'MILLESIME': '2023', 'NEUF': '1', 'ADRESSE': ' '.join(x for x in ((p or {}).get('addr:housenumber'), (p or {}).get('addr:street')) if x), 'NOMOFFICIE': (p or {}).get('name') or '', 'USAGE': (p or {}).get('building') or '', 'NIVEAUX': (p or {}).get('building:levels') or '', 'ZMINTOIT': f'{min(y for _, y, _ in P) + Y0:.1f}', 'ZMAXTOIT': f'{haut + Y0:.1f}', 'ZSOL': f'{y0 + .3 + Y0:.1f}'}, surfs=S)); R.append(dict(id=id_, x=round(c0.x, 1), z=round(c0.y, 1), h=round(haut - y0 - .3, 1), aire=round(aire), nom=nom, osm=bool(p)))
    for p, g in osm_batis(I, J):
        r = raster(g, x0, z0, n, .25)
        if r is None: continue
        s_, w = r; c = w.sum()
        if c < 400 or (vieux[s_][w] > 0).mean() > .45: continue
        q = w & np.isfinite(Z[s_]) & (h[s_] > 2.6) & (vieux[s_] == 0)
        if q.sum() < .4 * c: continue
        e = np.zeros((n, n), bool); e[s_] = cv2.morphologyEx(q.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0; ajoute(g, e, p.get('name') or '', p); e[s_] = w; pris |= cv2.dilate(e.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    lab, q = ndi.label(m & ~pris)
    for a, s_ in enumerate(ndi.find_objects(lab), 1):
        g = np.zeros((n, n), bool); g[s_] = lab[s_] == a
        if g.sum() > 16 * 60 and np.isfinite(Z[g]).mean() > .55 and np.median(h[g]) > 3: ajoute(None, g, '', None)
    return O, dict(neufs=R, demolis=dem)
def deja(I, J): return os.path.exists(D + f'{I}_{J}.json')
def fait(I, J):
    if not os.path.exists(LAS + 'bati/0_0.pkl'): return 'maquettes pas encore rangées (batis.py)'
    r = calcule(I, J)
    if r is None: return 'dalles absentes'
    O, R = r; os.makedirs(D, exist_ok=True); pickle.dump(O, open(D + f'{I}_{J}.pkl.tmp', 'wb'), 5); os.replace(D + f'{I}_{J}.pkl.tmp', D + f'{I}_{J}.pkl'); ecrit_json(D + f'{I}_{J}.json', R); g = sorted(R['neufs'], key=lambda q: -q['h'])[:4]
    return f"{len(O)} neufs (les plus hauts : {[(q['nom'], q['h'], q['aire']) for q in g]}), {len(R['demolis'])} à retirer"
if __name__ == '__main__':
    for s in sys.argv[1:]: t = time.time(); print(s, fait(*map(int, s.split(','))), round(time.time() - t, 1), 's', flush=True)
