"""Surfaces de la ville : chaussées (largeurs mesurées aux nœuds de bordure d'OSM), pistes, rues piétonnes, places, escaliers, verdure, trottoirs, cours.
-> eq_rues/surfaces.pkl"""
import pickle, collections, cv2
from scipy.spatial import cKDTree
from commun import *
from shapely.strtree import STRtree
from surfaces_outils import *
O = osm()
# ---------- immeubles, eau ----------
E = pickle.load(open(EQ + 'emprises.pkl', 'rb'))
B = U([g for g, h, y in E['l'] if h > 2.2 and g.area > 6]).buffer(0.25, join_style=2).buffer(-0.25, join_style=2)
B = propre(B, 4)
eau0 = U([g for p, g, c in O if p.get('water') == 'river' and 'Poly' in g.geom_type]).intersection(ZONE.buffer(5))
_r = np.load(RAW + 'relief_1m.npz'); H1 = _r['h']
# ---------- voies carrossables ----------
voies = []
for p, g, c in O:
    if g.geom_type != 'LineString' or c is None or base(p) not in AUTO or not dehors(p) or p.get('area') == 'yes': continue
    if not g.intersects(ZONE.buffer(30)): continue
    if p.get('service') in ('drive-through',) : continue
    P = np.array(g.coords)[:, :2]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    if s[-1] < 0.5: continue
    voies.append(dict(p=p, t=AUTO[base(p)], P=P, s=s, c=c, pont=pont(p), g=LineString(P), mes=[], lien=p['highway'].endswith('_link')))
noeuds = collections.defaultdict(list)                                     # nœud OSM -> [(voie, rang)]
for k, v in enumerate(voies):
    for i, q in enumerate(v['c']): noeuds[q].append((k, i))
print('voies', len(voies))
bord = {}                                                                  # nœuds de bordure
for p, g, c in O:
    if g.geom_type == 'Point' and p.get('barrier') == 'kerb': bord[g.coords[0][:2]] = p.get('kerb') or 'lowered'
def cle(c): return tuple(proj(np.array(c)))
passage = {}
for p, g, c in O:
    if g.geom_type == 'Point' and p.get('highway') == 'crossing': passage[g.coords[0][:2]] = p
def tangente(P, i):
    a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; d = b - a; return d / (np.hypot(*d) or 1)
# mesures : depuis chaque nœud voie/passage, marcher sur le trottoir jusqu'à la bordure
traversees, bas = [], []                                                   # passages dessinés ; bateaux (x, z, rayon)
nm = 0
for p, g, c in O:
    if c is None or p.get('highway') not in ('footway', 'path', 'pedestrian', 'cycleway') or g.geom_type != 'LineString' or not dehors(p) or not g.intersects(ZONE): continue
    P = np.array(g.coords)[:, :2]; cles = [tuple(q) for q in P]
    for i, q in enumerate(c):
        if q not in noeuds: continue
        res = {}
        for pas_, sens in ((-1, 'a'), (1, 'b')):
            j = i + pas_
            while 0 <= j < len(c) and c[j] not in noeuds and cles[j] not in bord: j += pas_
            if not 0 <= j < len(c): j -= pas_; fin = p.get('footway') == 'crossing' and j != i
            else: fin = cles[j] in bord
            if fin and j != i and c[j] not in noeuds: res[sens] = (P[j], bord.get(cles[j]))
        for k, r in noeuds[q][:2]:
            v = voies[k]; t = tangente(v['P'], r); n = np.array([-t[1], t[0]])
            for q_, kb in res.values():
                w = float((q_ - P[i]) @ n); l = abs(float((q_ - P[i]) @ t))
                if 1.2 < abs(w) < 13 and l < 1.2 * abs(w) + 1: v['mes'].append((v['s'][r], 1 if w > 0 else -1, abs(w), kb)); nm += 1
        if p.get('footway') == 'crossing' or c[i] in passage or cles[i] in passage:
            k, r = noeuds[q][0]; n_ = passage.get(cles[i], {})
            traversees.append(dict(o=P[i], bouts=[x[0] for x in res.values()], t=tangente(voies[k]['P'], r), voie=k, p={**{a: b for a, b in p.items() if a.startswith('crossing')}, **n_}))
        for q_, kb in res.values():
            if kb != 'raised': bas.append((*q_, 1.7))
print('mesures de bordure', nm, 'traversées', len(traversees))

def cote(p, k, d):  # attribut par côté
    return p.get(f'{k}:{d}', p.get(f'{k}:both', None if k != 'cycleway' else p.get(k)))
def bande(v):
    p, t = v['p'], v['t']; sens = p.get('oneway') in ('yes', '1', 'true', '-1')
    n = nombre(p.get('lanes')); n = int(n) if n else (1 if sens or t >= 6 else 2)
    wl = {0: 3.4, 1: 3.1, 2: 3.1, 3: 3.0, 4: 3.0, 5: 2.8, 6: 2.7, 7: 2.6}[t]
    w = n * wl + (0.8 if n == 1 else 0.2); cy = {}
    for d in ('left', 'right'):
        x = cote(p, 'cycleway', d); y = p.get(f'cycleway:{d}:lane')
        cy[d] = 1.4 if x in ('lane', 'opposite_lane') and y != 'advisory' else 0
        if p.get('cycleway') == 'lane' and d == 'left' and sens and p.get('cycleway:left') is None: cy[d] = 0
    v['n'] = n; v['sens'] = sens; v['cy'] = cy
    W = nombre(p.get('width')) or nombre(p.get('est_width'))
    if W and 2 < W < 25: return {'left': W / 2, 'right': W / 2}
    return {'left': w / 2 + cy['left'], 'right': w / 2 + cy['right']}
PK = {'parallel': 2.0, 'diagonal': 4.4, 'perpendicular': 4.9}
def stationnement(v):
    o = {}
    for d in ('left', 'right'):
        x = cote(v['p'], 'parking', d)
        if x in ('lane', 'street_side', 'half_on_kerb', 'on_street', 'parallel'): o[d] = (PK.get(cote(v['p'], 'parking', d + ':orientation') or v['p'].get('parking:both:orientation') or 'parallel', 2.0), v['p'].get(f'parking:{d}:orientation') or v['p'].get('parking:both:orientation') or 'parallel')
    return o
# médiane des mesures par rue (même nom, même type) pour les tronçons sans mesure
parnom = collections.defaultdict(lambda: {-1: [], 1: []})
for v in voies:
    for s, d, w, kb in v['mes']: parnom[(v['p'].get('name'), v['t'], v['p'].get('lanes'))][d].append(w)
chaus = collections.defaultdict(list); chausp = collections.defaultdict(list); places_pk = []
for v in voies:
    d0 = bande(v); pk = stationnement(v) if not v['pont'] else {}; v['pk'] = pk
    L = v['s'][-1]; st = np.unique(np.round(np.r_[v['s'], np.arange(0, L, 4.0), L, [x for m in v['mes'] for x in (m[0] - 5.5, m[0] - 4, m[0] + 4, m[0] + 5.5)]], 2)); st = st[(st >= 0) & (st <= L)]
    X = np.interp(st, v['s'], v['P'][:, 0]); Z = np.interp(st, v['s'], v['P'][:, 1])
    dx = np.interp(st + .5, v['s'], v['P'][:, 0]) - np.interp(st - .5, v['s'], v['P'][:, 0]); dz = np.interp(st + .5, v['s'], v['P'][:, 1]) - np.interp(st - .5, v['s'], v['P'][:, 1])
    l = np.hypot(dx, dz); l[l == 0] = 1; nx, nz = -dz / l, dx / l
    v['st'] = st; v['w'] = {}; v['pkw'] = {}
    for d, sg in (('left', -1), ('right', 1)):
        m = sorted([(s, w) for s, q, w, kb in v['mes'] if q == sg])
        nomm = parnom[(v['p'].get('name'), v['t'], v['p'].get('lanes'))][sg] if v['p'].get('name') else []
        dmax = d0[d] + 5.5
        m = [(s, w) for s, w in m if w < dmax]
        if m: w = np.interp(st, *zip(*m))
        elif len(nomm) >= 2 and v['t'] <= 6: w = np.full(len(st), min(float(np.median(nomm)), dmax))
        else: w = np.full(len(st), d0[d])
        if d in pk and v['t'] <= 6:                                          # places le long de la voie, interrompues aux passages
            large = float(np.median(w)) > d0[d] + 1.5
            pr = np.min([np.abs(st - s) for s, *_ in v['mes']], axis=0) if v['mes'] else np.full(len(st), 99.)
            pr = np.minimum(pr, np.minimum(st, L - st) + 1)
            f = np.clip((pr - 4) / 1.5, 0, 1)
            if not large: v['pkw'][d] = (f * pk[d][0], pk[d][1], w.copy()); w = w + f * pk[d][0]
            else: v['pkw'][d] = ((f > .5) * pk[d][0], pk[d][1], np.maximum(w - pk[d][0], 1))
        if not v['pont']:
            f = libre(B, X, Z, nx * sg, nz * sg); marge = 0.15 if v['p'].get('sidewalk') == 'no' or v['t'] == 7 else (0.9 if v['t'] >= 5 else 1.4)
            # façade plus proche sur les 3 stations voisines
            f = np.minimum(f, np.minimum(np.r_[f[1:], f[-1]], np.r_[f[0], f[:-1]])); w = np.minimum(w, np.maximum(f - marge, 1.1))
        w = np.convolve(np.pad(w, 1, mode='edge'), [.25, .5, .25], 'valid') if len(w) > 2 and not v['mes'] else w
        v['w'][d] = w
    a = np.stack([X - nx * v['w']['left'], Z - nz * v['w']['left']], 1); b = np.stack([X + nx * v['w']['right'], Z + nz * v['w']['right']], 1)
    v['XZ'] = np.stack([X, Z], 1); v['N'] = np.stack([nx, nz], 1)
    q = [Polygon([a[i], a[i + 1], b[i + 1], b[i]]) for i in range(len(st) - 1)]
    q = [x if x.is_valid else x.convex_hull for x in q]
    j = [Point(X[i], Z[i]).buffer(min(v['w']['left'][i], v['w']['right'][i]) - .02, 6) for i in range(len(st)) if i in (0, len(st) - 1) or np.dot([nx[i], nz[i]], [nx[i - 1], nz[i - 1]]) < .995]
    G = U(q + j); v['G'] = G
    m = surf(v['p'], MATV, 'asphalte'); v['mat'] = m
    (chausp if v['pont'] else chaus)[m].append(G)
# arrondi des carrefours : rayon de bordure 3,5 à 6 m
deg = collections.Counter()
for v in voies:
    if v['pont']: continue
    for i, q in enumerate(v['c']): deg[q] += 1 if i in (0, len(v['c']) - 1) else 2
carre = [(proj(np.array(q)), min(voies[k]['t'] for k, _ in noeuds[q]), max(max(voies[k]['w']['left'].max(), voies[k]['w']['right'].max()) for k, _ in noeuds[q])) for q, n in deg.items() if n >= 3 and all(voies[k]['t'] <= 6 for k, _ in noeuds[q])]
print('carrefours', len(carre))
tout = U([g for l in chaus.values() for g in l])
fer = tout.buffer(4.5, 8).buffer(-4.5, 8).difference(tout)
cz = STRtree([Point(q).buffer(w + 5.5) for q, t, w in carre]); add = []
for q in polys(fer):
    if q.area < 0.05 or q.area > 45: continue
    k = cz.query(q, 'intersects')
    if len(k): add.append(q.intersection(shapely.union_all(cz.geometries[k])))
nB = B.buffer(0.9)
arr = propre(U(add).difference(nB), 0); chaus['asphalte'].append(arr); tout = tout.union(arr, grid_size=GR)
# îlots de traversée
ilots = []
for p, g, c in O:
    if p.get('footway') == 'traffic_island' and g.geom_type == 'LineString' and g.length > .8 and g.intersects(ZONE):
        a, b = np.array(g.coords[0][:2]), np.array(g.coords[-1][:2]); m = (a + b) / 2; k = STRtree  # orientation : voie la plus proche
        ilots.append((m, a, b))
vt = STRtree([v['g'] for v in voies]); il = []
for m, a, b in ilots:
    k = vt.nearest(Point(m)); v = voies[k]; r = int(np.argmin(np.hypot(*(v['P'] - m).T))); t = tangente(v['P'], r); L = np.hypot(*(b - a)); n = np.array([-t[1], t[0]])
    w = max(.5, abs((b - a) @ n) / 2 - .25)
    il.append(LineString([m - t * 4.5, m + t * 4.5]).buffer(w, 6, cap_style='round'))
il = U(il).difference(B)
petits = tout.difference(il)
# morceaux non-chaussée minuscules -> chaussée
tr_ = [Polygon(i) for q in polys(petits) for i in q.interiors if Polygon(i).area < 2.5]
tout = petits.union(U(tr_), grid_size=GR) if tr_ else petits
tout = tout.buffer(.7, 3).buffer(-1.7, 3).buffer(1.0, 3).union(U([v['G'] for v in voies if v['t'] == 7 and not v['pont']]).difference(il), grid_size=GR)   # efface les décrochements d'un tronçon à l'autre
tout = propre(tout.difference(B).simplify(.03), 1)
# répartition par matériau : le matériau « pavé » ne l'emporte pas au carrefour
reste = tout; CH = {}
for m in ('asphalte', 'beton', 'pave', 'pave_vieux', 'bois', 'dalle_granit'):
    if m in chaus:
        Um = propre(U(chaus[m]), 0); CH[m] = propre(reste.intersection(Um, grid_size=GR), .5); reste = propre(reste.difference(Um, grid_size=GR), 0)
CH['asphalte'] = propre(CH['asphalte'].union(propre(reste, .01), grid_size=GR), .5)
pkl = {'voies': voies, 'traversees': traversees, 'bas': bas, 'B': B, 'chaussees': CH, 'chaussee': tout, 'ponts': {m: U(l) for m, l in chausp.items()}, 'carrefours': carre}
pickle.dump(pkl, open(EQ + 'chaussees.pkl', 'wb'), protocol=4)
print({m: round(g.area) for m, g in CH.items()}, 'ponts', {m: round(g.area) for m, g in pkl['ponts'].items()})
