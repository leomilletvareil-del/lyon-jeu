"""Réseau à pied, vraies places de stationnement et arrêts d'un secteur -> public/ville/sol/p_I_J.pk (lu par src/sol/pietons.js).
usage : pietons_secteur.py I_J …    (après plan.py et peinture.py)
  meta json {n, noeuds: [x, z, …] en cm depuis le coin nord-ouest, aretes: [[a, b, type, largeur dm, [dx, dz, …] cm successifs, feu?]], types, stationnements: [[x cm, z cm, cap, type]], arrets: [{x, z, cap, nom, abri, lignes}], compte}
  Les nœuds posés sur le bord du secteur se retrouvent à la même place dans le secteur voisin : le lecteur les réunit (à 5 cm près)."""
import sys, os, pickle, math, collections, time
import numpy as np, cv2, shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.strtree import STRtree
from plan import EQ, X0, Z0, C, Source, polys, lignes, nombre, dehors, est_pont
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); import paquet
TYPES = ['trottoir', 'pietonne', 'passage', 'place', 'escalier']; PAS = .5; MG = 30
def masque(g, x0, z0, n):
    m = np.zeros((n, n), np.uint8)
    for p in polys(g): cv2.fillPoly(m, [np.round((np.asarray(r.coords)[:, :2] - [x0, z0]) / PAS * 16).astype(np.int32) for r in [p.exterior, *p.interiors]], 1, cv2.LINE_8, 4)
    return m
def secteur(I, J):
    t0 = time.time(); S = Source(I, J); P = pickle.load(open(f'{EQ}plan/{I}_{J}.pkl', 'rb')); R, B, V = P['R'], P['B'], P['voies']; x0, z0 = X0 + I * C, Z0 + J * C; car = box(x0, z0, x0 + C, z0 + C); n = int((C + 2 * MG) / PAS) + 1; ox, oz = x0 - MG, z0 - MG
    mb, mc = masque(B, ox, oz, n), masque(R, ox, oz, n); db = cv2.distanceTransform(1 - mb, cv2.DIST_L2, 5) * PAS; dc = cv2.distanceTransform(1 - mc, cv2.DIST_L2, 5) * PAS; sdc = dc - cv2.distanceTransform(mc, cv2.DIST_L2, 5) * PAS
    ix = lambda Q: (np.clip(((Q[:, 1] - oz) / PAS).round().astype(int), 1, n - 2), np.clip(((Q[:, 0] - ox) / PAS).round().astype(int), 1, n - 2)); W = []
    for p, k, g, A in S.osm:
        if k != 'L' or not dehors(p) or len(A[0]) < 2 or p.get('access') in ('private', 'no') or p.get('foot') == 'no' or p.get('area') == 'yes': continue
        h = p.get('highway'); ty = ('passage' if p.get('footway') in ('crossing', 'traffic_island') else 'trottoir') if h in ('footway', 'path') else 'escalier' if h == 'steps' else 'pietonne' if h in ('pedestrian', 'living_street') else None
        if ty: W.append((p, A[0][:, :2].astype(float), ty))
    cn = collections.Counter(); cle = lambda q: (round(float(q[0]), 2), round(float(q[1]), 2))
    for p, c, ty in W:
        for i, q in enumerate(c): cn[cle(q)] += 2 if i in (0, len(c) - 1) else 1
    N, nk, E = [], {}, []
    def noeud(k, q):
        if k not in nk: nk[k] = len(N); N.append((float(q[0]), float(q[1])))
        return nk[k]
    feux = np.array([[g.x, g.y] for p, k, g, A in S.osm if k == 'P' and p.get('highway') == 'traffic_signals']).reshape(-1, 2)
    for p, c, ty in W:
        K = [cle(q) for q in c]; c = c.copy()
        if ty == 'trottoir':                                                 # recentré quand le tracé frôle la chaussée ou le mur
            for k in range(1, len(c) - 1):
                if cn[K[k]] > 1: continue
                for _ in range(6):
                    j, i = ix(c[k:k + 1]); j, i = j[0], i[0]; a, b = sdc[j, i], db[j, i]
                    if min(a, b) > .55: break
                    f = sdc if a < b else db; g = np.array([f[j, i + 1] - f[j, i - 1], f[j + 1, i] - f[j - 1, i]]); l = np.hypot(*g)
                    if l < 1e-3: break
                    c[k] += g / l * .3
        de = 0
        for i in range(1, len(c)):
            if cn[K[i]] <= 1 and i < len(c) - 1: continue
            x = c[de:i + 1]; ka, kb = K[de], K[i]; de = i; g = LineString(x)
            if g.length < .4 or not g.intersects(car): continue
            q = g.intersection(car); q = max(lignes(q), key=lambda l: l.length, default=None)
            if q is None or q.length < .3: continue
            y = np.asarray(q.simplify(.12).coords); s = np.asarray(shapely.segmentize(q, 3).coords); j, k = ix(s); la = nombre(p.get('width')) or (3.2 if ty == 'passage' else 2 * float(np.median(np.minimum(db[j, k], np.where(mc[j, k] > 0, .4, dc[j, k]))))); la = min(max(la, .8), {'trottoir': 5, 'pietonne': 9, 'passage': 4, 'escalier': 6}[ty])
            coupe = lambda e, o, ko: noeud(ko if np.hypot(*(e - o)) < .02 else ('b', round(float(e[0]), 1), round(float(e[1]), 1)), e); e = [coupe(y[0], x[0], ka), coupe(y[-1], x[-1], kb), TYPES.index(ty), int(round(la * 10)), y]
            if ty == 'passage' and p.get('crossing') in ('traffic_signals', 'controlled') and len(feux): d = np.hypot(*(feux - y.mean(0)).T); e.append(int(d.min() < 16))
            E.append(e)
    # places : maillage lâche relié aux trottoirs voisins
    nn = len(N); T = STRtree(shapely.points(np.array(N))) if nn else None; Bp = B; shapely.prepare(Bp)
    for c_, m_, t_, g_ in P['classes']:
        if c_ != 'place' or m_ in ('herbe', 'sous_bois'): continue
        for q in polys(shapely.simplify(g_, .3)):
            if q.area < 500: continue
            r = q.buffer(-1.5); q6 = q.buffer(6); shapely.prepare(r); shapely.prepare(q6); G = {}
            if r.is_empty: continue
            a0, b0, a1, b1 = r.bounds; gx, gz = np.arange(math.ceil(a0 / 13) * 13, a1, 13.), np.arange(math.ceil(b0 / 13) * 13, b1, 13.)
            for a in gx:
                for b in gz:
                    if r.contains(Point(a, b)) and car.contains(Point(a, b)): G[(round(a / 13), round(b / 13))] = noeud(('p', a, b), (a, b))
            for (u, v), n0 in G.items():
                for d in ((1, 0), (0, 1), (1, 1), (1, -1)):
                    k = G.get((u + d[0], v + d[1]))
                    if k is not None and (d[0] * d[1] == 0 or (u + v) % 2 == 0) and r.contains(LineString([N[n0], N[k]])): E.append([n0, k, 3, 60, np.array([N[n0], N[k]])])
                if T is not None:
                    for k in T.query_nearest(Point(N[n0]), max_distance=14):
                        l = LineString([N[n0], N[int(k)]])
                        if q6.contains(l) and not shapely.intersects(Bp, l): E.append([n0, int(k), 3, 30, np.asarray(l.coords)]); break
    # stationnement : véhicules arrêtés le long d'une bordure ou sur un parking, vus sur la photo ; les trous d'une même file sont rendus
    f = f'{EQ}peinture/{I}_{J}.pkl'; A = pickle.load(open(f, 'rb'))['autos'] if os.path.exists(f) else []; Rb = R.boundary if not R.is_empty else None; Vg = [LineString(v['P']) for v in V]; Tv = STRtree(Vg) if V else None; pl, rang = [], collections.defaultdict(list); vus = 0
    for x, z, l, w, th, conf, g in A:
        if not (x0 <= x < x0 + C and z0 <= z < z0 + C) or not 3 < l < 7 or not 1.3 < w < 2.7 or Tv is None: continue
        vus += 1; k = int(Tv.nearest(Point(x, z))); v = V[k]; q = Vg[k]; s = q.project(Point(x, z)); a, b = q.interpolate(max(s - .6, 0)), q.interpolate(min(s + .6, q.length)); t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1; o = q.interpolate(s); e = np.array([x - o.x, z - o.y]); d = float(e @ np.array([-t[1], t[0]])); i = min(max(int(np.searchsorted(v['st'], s)), 0), len(v['st']) - 1); u = np.array([math.cos(th), math.sin(th)]); co = abs(float(u @ t)); dd = shapely.contains_xy(R, x, z); bord = Rb.distance(Point(x, z)) if Rb is not None else 9
        if dd and bord > w / 2 + 1.0 and co > .8 and abs(d) < (v['w']['right' if d > 0 else 'left'][i]) - w - .4: continue    # il roule
        if co > .8: sens = 1 if d > 0 or v['p'].get('oneway') in ('yes', '1') else -1; cap = math.atan2(t[0] * sens, t[1] * sens); rang[k, d > 0, sens].append((s, d, cap))
        else: u = u if u @ -e > 0 else -u; cap = math.atan2(u[0], u[1])
        pl.append((x, z, cap, 'v'))
    for (k, _, sens), L in rang.items():
        L.sort()
        for (s0, d0, c0), (s1, d1, c1) in zip(L, L[1:]):
            m = int(round((s1 - s0) / 5.6)) - 1
            if 1 <= m <= 3 and abs(d1 - d0) < .8:
                for j in range(1, m + 1):
                    s = s0 + (s1 - s0) * j / (m + 1); q = Vg[k]; o = q.interpolate(s); a, b = q.interpolate(max(s - .6, 0)), q.interpolate(min(s + .6, q.length)); t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1; d = d0 + (d1 - d0) * j / (m + 1); x, z = o.x - t[1] * d, o.y + t[0] * d
                    if car.contains(Point(x, z)) and not any((x - a_) ** 2 + (z - b_) ** 2 < 9 for a_, b_, *_ in pl): pl.append((x, z, math.atan2(t[0] * sens, t[1] * sens), 'l' if False else 'v'))
    for nom, ty in (('livraisons', 'l'), ('pmr', 'h')):
        for p, k, g, A_ in S.of.get(nom, []):
            x, z = A_[0][0]; best = min(((x - a) ** 2 + (z - b) ** 2, i) for i, (a, b, *_) in enumerate(pl)) if pl else (99, 0)
            if best[0] < 16: a, b, c, _ = pl[best[1]]; pl[best[1]] = (a, b, c, ty)
    ar = []
    for p, k, g, A_ in S.of.get('arrets', []):
        x, z = A_[0][0]
        if not (x0 <= x < x0 + C and z0 <= z < z0 + C) or Tv is None: continue
        q = Vg[int(Tv.nearest(Point(x, z)))]; o = q.interpolate(q.project(Point(x, z))); ar.append(dict(x=round(float(x), 2), z=round(float(z), 2), cap=round(math.atan2(o.x - x, o.y - z), 2), nom=p.get('nom', ''), lignes=p.get('desserte', ''), abri=int(any(k2 == 'P' and p2.get('highway') == 'bus_stop' and p2.get('shelter') == 'yes' and g2.distance(Point(x, z)) < 12 for p2, k2, g2, _ in S.osm))))
    # morceaux trop petits écartés, sauf ceux qui touchent le bord
    par = list(range(len(N)))
    def rac(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for e in E: par[rac(e[0])] = rac(e[1])
    au_bord = {rac(i) for i, (x, z) in enumerate(N) if min(x - x0, x0 + C - x, z - z0, z0 + C - z) < .06}; ta = collections.Counter(rac(e[0]) for e in E); E = [e for e in E if ta[rac(e[0])] >= 8 or rac(e[0]) in au_bord]; ut = sorted({k for e in E for k in e[:2]}); nv = {k: i for i, k in enumerate(ut)}; cm = lambda v, o: int(round((float(v) - o) * 100)); ar_ = []
    for e in E:
        y = np.round((e[4] - [x0, z0]) * 100).astype(int); a, b = N[e[0]], N[e[1]]; y[0], y[-1] = (cm(a[0], x0), cm(a[1], z0)), (cm(b[0], x0), cm(b[1], z0)); ar_.append([nv[e[0]], nv[e[1]], e[2], e[3], [int(v) for v in np.diff(y, axis=0)[:-1].ravel()]] + ([1] if len(e) > 5 and e[5] else []))
    no = [v for k in ut for v in (cm(N[k][0], x0), cm(N[k][1], z0))]; f = RAC + f'/public/ville/sol/p_{I}_{J}.pk'; paquet.ecrit(f + '.tmp', {'meta': (dict(v=1, types=TYPES, noeuds=no, aretes=ar_, stationnements=[[cm(x, x0), cm(z, z0), round(c, 2), t] for x, z, c, t in pl], arrets=ar, compte=dict(vehicules=vus, places=len(pl))), 'json.gz')}); os.replace(f + '.tmp', f)
    print(I, J, 'nœuds', len(ut), 'arêtes', len(ar_), {TYPES[k]: v for k, v in collections.Counter(e[2] for e in ar_).items()}, 'véhicules vus', vus, 'places', len(pl), 'arrêts', len(ar), round(time.time() - t0, 1), 's', os.path.getsize(f) // 1024, 'Ko', flush=True)
if __name__ == '__main__':
    for a in sys.argv[1:]: secteur(*map(int, a.split('_')))
