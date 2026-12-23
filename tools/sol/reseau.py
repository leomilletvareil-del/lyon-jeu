"""Réseau pour la circulation, le GPS et les piétons -> public/ville/reseau.json
Clés nodes / e / names / signals : mêmes conventions que legacy/src/city.json (décimètres, y vers le nord), positions recalées sur les nouvelles chaussées.
Clés nouvelles (mètres, z vers le sud) : pietons {noeuds, aretes, attente}, stationnements [[x, z, cap, type]], arrets [{x, z, cap, nom}]."""
import pickle, json, collections
from scipy import ndimage as ndi
from surfaces_outils import *
import time; T0 = time.time(); print_ = lambda *a: print(round(time.time() - T0), *a, flush=True)
O = osm(); D = pickle.load(open(EQ + 'chaussees.pkl', 'rb')); K = pickle.load(open(EQ + 'classes.pkl', 'rb')); places = pickle.load(open(EQ + 'places.pkl', 'rb')); voies = D['voies']
BBX = box(-1250, -2150, 1150, 870); dm = lambda v: int(round(v * 10))
names, ni = [''], {'': 0}
def nid(n):
    n = n or ''
    if n not in ni: ni[n] = len(names); names.append(n)
    return ni[n]
W = []                                                                     # tronçons OSM : voitures, rues piétonnes, passerelles
for v in voies:
    if v['p'].get('service') in ('parking_aisle', 'driveway') and not v['pont'] or (v['p'].get('access') in ('private', 'no') and v['t'] == 7): continue
    st = v['st']; dr = v['w']['right'] - (v['pkw']['right'][0] if 'right' in v['pkw'] else 0) - v['cy'].get('right', 0); ga = v['w']['left'] - (v['pkw']['left'][0] if 'left' in v['pkw'] else 0) - v['cy'].get('left', 0)
    W.append(dict(t=v['t'], p=v['p'], c=v['c'], P=v['P'], s=v['s'], st=st, off=np.clip((dr - ga) / 2, -2.6, 2.6), lar=np.maximum(dr + ga, 2.6), b=int(v['pont'])))
for p, g, c in O:
    if c is None or g.geom_type != 'LineString' or not dehors(p) or not g.intersects(BBX) or p.get('area') == 'yes': continue
    h = p.get('highway'); t = 8 if h == 'pedestrian' else 9 if h in ('footway', 'cycleway', 'path') and pont(p) else None
    if t is None: continue
    P = np.array(g.coords)[:, :2]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; W.append(dict(t=t, p=p, c=c, P=P, s=s, st=s, off=np.zeros(len(s)), lar=np.full(len(s), nombre(p.get('width')) or (6.0 if t == 8 else 3.0)), b=int(pont(p))))
cnt = collections.Counter()
for w in W:
    for i, q in enumerate(w['c']): cnt[q] += 2 if i in (0, len(w['c']) - 1) else 1
E = []
for w in W:
    P, c = w['P'], w['c']; de = 0
    for i in range(1, len(c)):
        if cnt[c[i]] > 1 or i == len(c) - 1:
            a, b = de, i; de = i; s0, s1 = w['s'][a], w['s'][b]
            if s1 - s0 < .5 or not BBX.intersects(LineString(P[a:b + 1])): continue
            q = np.unique(np.r_[w['s'][a:b + 1], np.arange(s0, s1, 8.0), s1, min(s0 + 6, (s0 + s1) / 2), max(s1 - 6, (s0 + s1) / 2)]); x = np.stack([np.interp(q, w['s'], P[:, 0]), np.interp(q, w['s'], P[:, 1])], 1)
            d = np.stack([np.interp(q + .8, w['s'], P[:, 0]) - np.interp(q - .8, w['s'], P[:, 0]), np.interp(q + .8, w['s'], P[:, 1]) - np.interp(q - .8, w['s'], P[:, 1])], 1); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]
            of = np.interp(q, w['st'], w['off']); n = np.stack([-d[:, 1], d[:, 0]], 1)
            E.append(dict(w=w, a=c[a], b=c[b], q=q - s0, x=x + n * of[:, None], l=float(np.median(np.interp(q, w['st'], w['lar']))), brut=(x[0], x[-1])))
nk, nxy = {}, []; som = collections.defaultdict(list)
for e in E:
    for k, i in ((e['a'], 0), (e['b'], -1)): som[k].append((e['x'][i], e['l'] * (3 if e['w']['t'] <= 7 else .01)))
for e in E:
    for k in (e['a'], e['b']):
        if k not in nk: nk[k] = len(nxy); r = som[k]; nxy.append(sum(x * l for x, l in r) / sum(l for x, l in r))
    q, x, L = e['q'], e['x'], e['q'][-1]                                     # rejoint les nœuds en douceur
    w0 = np.clip(1 - q / 6, 0, 1)[:, None]; w1 = np.clip(1 - (L - q) / 6, 0, 1)[:, None]; e['x'] = x + (nxy[nk[e['a']]] - x[0]) * w0 + (nxy[nk[e['b']]] - x[-1]) * w1
# le réseau doit rester dans la zone et d'un seul tenant pour les voitures
out = []; axes = []
for e in E:
    p = e['w']['p']; g = LineString(e['x']).simplify(.12); ow = p.get('oneway'); o = 1 if ow in ('yes', '1', 'true') or p.get('junction') == 'roundabout' else 0; pts = np.array(g.coords); a, b = nk[e['a']], nk[e['b']]
    if ow == '-1': pts = pts[::-1]; a, b = b, a; o = 1
    out.append([e['w']['t'], nid(p.get('name')), o, int(nombre(p.get('lanes')) or 0), dm(e['l']), e['w']['b'], a, b, [dm(v) for x, z in pts for v in (x, -z)]]); axes.append(LineString(pts))
auto = [i for i, e in enumerate(out) if e[0] <= 7]; at = shapely.STRtree([axes[i] for i in auto])
sig, feux = [], []
for p, g, c in O:
    if g.geom_type != 'Point' or p.get('highway') != 'traffic_signals' or not BBX.contains(g): continue
    k = int(at.nearest(g)); L = axes[auto[k]]
    if L.distance(g) > 5: continue
    s = L.project(g); q = L.interpolate(s); a, b = L.interpolate(max(s - 1, 0)), L.interpolate(min(s + 1, L.length)); t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1
    if any(np.hypot(q.x - f['x'], q.y - f['z']) < 2.5 for f in feux): continue
    di = p.get('traffic_signals:direction') or p.get('direction'); sens = [1] if out[auto[k]][2] else ([1] if di == 'forward' else [-1] if di == 'backward' else [1, -1])
    # le sens OSM peut être inverse de celui du tronçon retourné : sans importance pour un sens unique
    sig += [dm(q.x), dm(-q.y)]; feux.append(dict(id=len(feux), x=round(q.x, 2), z=round(q.y, 2), e=auto[k], s=round(s, 1), t=[round(float(t[0]), 3), round(float(t[1]), 3)], sens=sens, passage=bool(p.get('crossing') or p.get('crossing_ref'))))
print_('voies')
# ---------- piétons ----------
B = K['B']; pas = .5; NX2, NZ2 = 2 * (X1 - X0) + 1, 2 * (Z1 - Z0) + 1
mb = masque(B, pas, X0, Z0, NX2, NZ2); mc = masque(D['chaussee'], pas, X0, Z0, NX2, NZ2)
import cv2
db = cv2.distanceTransform(1 - mb, cv2.DIST_L2, 5) * pas; dc = cv2.distanceTransform(1 - mc, cv2.DIST_L2, 5) * pas; dci = cv2.distanceTransform(mc, cv2.DIST_L2, 5) * pas; sdc = dc - dci
def ix(P): return np.clip(((P[:, 1] - Z0) / pas).round().astype(int), 1, NZ2 - 2), np.clip(((P[:, 0] - X0) / pas).round().astype(int), 1, NX2 - 2)
PW = []
for p, g, c in O:
    if c is None or g.geom_type != 'LineString' or not dehors(p) or not g.intersects(BBX): continue
    h = p.get('highway')
    if p.get('access') in ('private', 'no') or p.get('foot') == 'no': continue
    if h in ('footway', 'path'): ty = 'passage' if p.get('footway') in ('crossing', 'traffic_island') else 'trottoir'
    elif h in ('pedestrian', 'steps', 'living_street'): ty = 'pietonne'
    else: continue
    PW.append((p, np.array(g.coords)[:, :2], c, ty))
cn = collections.Counter()
for p, P, c, ty in PW:
    for i, q in enumerate(c): cn[q] += 2 if i in (0, len(c) - 1) else 1
pn, pk, pa = [], {}, []
def noeud(k, x):
    if k not in pk: pk[k] = len(pn); pn.append([round(float(x[0]), 2), round(float(x[1]), 2)])
    return pk[k]
ft = shapely.STRtree([Point(f['x'], f['z']) for f in feux])
for p, P, c, ty in PW:
    de = 0
    if ty == 'trottoir':                                                     # recentre les points trop près de la chaussée ou du mur
        j, i = ix(P); dedans = mc[j, i] > 0
        for k in range(1, len(P) - 1):
            for _ in range(6):
                jj, ii = ix(P[k:k + 1]); jj, ii = jj[0], ii[0]; a, b = sdc[jj, ii], db[jj, ii]
                if min(a, b) > .55: break
                f = sdc if a < b else db; gx = f[jj, ii + 1] - f[jj, ii - 1]; gz = f[jj + 1, ii] - f[jj - 1, ii]; l = np.hypot(gx, gz)
                if l < 1e-3: break
                P[k] = P[k] + np.array([gx, gz]) / l * .3
    for i in range(1, len(c)):
        if cn[c[i]] > 1 or i == len(c) - 1:
            a, b = de, i; de = i; x = P[a:b + 1]; 
            if np.hypot(*np.diff(x, axis=0).T).sum() < .4 or not BBX.contains(Point(x[len(x) // 2])): continue
            y = np.array(shapely.segmentize(LineString(x), 3).coords); j, k = ix(y); l = 2 * float(np.median(np.minimum(db[j, k], np.where(mc[j, k] > 0, .4, dc[j, k])))) if ty != 'passage' else 3.0
            l = min(max(nombre(p.get('width')) or l, .8), {'trottoir': 5, 'pietonne': 9, 'passage': 3.2}[ty]); s = np.array(LineString(x).simplify(.12).coords)
            e = dict(a=noeud(c[a], P[a]), b=noeud(c[b], P[b]), points=[[round(float(u), 2), round(float(w), 2)] for u, w in s], largeur=round(l, 1), type=ty)
            if ty == 'passage' and p.get('crossing') == 'traffic_signals':
                q = ft.query_nearest(Point(x[len(x) // 2]), max_distance=14)
                if len(q): e['feu'] = int(q[0]); e['phase'] = None
            pa.append(e)
print_('trottoirs')
# places : maillage lâche relié aux rues voisines
t0 = shapely.STRtree(shapely.points(np.array(pn))); np0 = np.array(pn); dejav = np.zeros((0, 2))
for c_, m_, g_ in K['classes']:
    if c_ != 'place': continue
    for q in polys(g_):
        if q.area < 500: continue
        r = q.buffer(-1.5); q6 = q.buffer(6); shapely.prepare(q6); shapely.prepare(r); BL = B.intersection(q6.envelope.buffer(5)); shapely.prepare(BL); x0, z0, x1, z1 = r.bounds if not r.is_empty else (0, 0, 0, 0); G = {}
        for a in np.arange(x0 + 4, x1, 13.0):
            for b in np.arange(z0 + 4, z1, 13.0):
                if r.contains(Point(a, b)): G[(round((a - x0 - 4) / 13), round((b - z0 - 4) / 13))] = noeud(('p', a, b), (a, b))
        for (u, v), n0 in G.items():
            for d in ((1, 0), (0, 1), (1, 1), (1, -1)):
                k = G.get((u + d[0], v + d[1]))
                if k is not None and (d[0] * d[1] == 0 or (u + v) % 2 == 0) and r.contains(LineString([pn[n0], pn[k]])): pa.append(dict(a=n0, b=k, points=[pn[n0], pn[k]], largeur=7, type='place'))
            for k in t0.query_nearest(Point(pn[n0]), max_distance=14):
                if q6.contains(LineString([pn[n0], pn[int(k)]])) and not BL.intersects(LineString([pn[n0], pn[int(k)]])): pa.append(dict(a=n0, b=int(k), points=[pn[n0], pn[int(k)]], largeur=3, type='place')); break
print_('places')
# garde les morceaux assez grands
par = list(range(len(pn)))
def rac(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for e in pa: par[rac(e['a'])] = rac(e['b'])
tai = collections.Counter(rac(e['a']) for e in pa); pa = [e for e in pa if tai[rac(e['a'])] >= 12]; ut = sorted({k for e in pa for k in (e['a'], e['b'])}); re_ = {k: i for i, k in enumerate(ut)}
for e in pa: e['a'], e['b'] = re_[e['a']], re_[e['b']]
# phase du feu : 0 si la rue traversée va nord-sud (même règle que le jeu)
for e in pa:
    if 'feu' in e: f = feux[e['feu']]; e['phase'] = 0 if abs(f['t'][1]) > .707 else 1
pnn = [pn[k] for k in ut]
# arrêts de bus et bancs
vt = shapely.STRtree([v['g'] for v in voies]); arrets, attente = [], []
def vers_rue(x, z):
    v = voies[int(vt.nearest(Point(x, z)))]; s = v['g'].project(Point(x, z)); q = v['g'].interpolate(s); return float(np.arctan2(q.x - x, q.y - z)), float(np.hypot(q.x - x, q.y - z))
for p, g, c in O:
    if g.geom_type != 'Point' or not BBX.contains(g): continue
    x, z = g.x, g.y
    if p.get('highway') == 'bus_stop': cap, d = vers_rue(x, z); arrets.append(dict(x=round(x, 2), z=round(z, 2), cap=round(cap, 2), type='arret', nom=p.get('name', ''), abri=int(p.get('shelter') == 'yes')))
aut = {}
json.dump(dict(v=5, e=out, nodes=[[dm(x), dm(-z)] for x, z in nxy], names=names, signals=sig, feux=feux, stationnements=[[round(x, 2), round(z, 2), round(c, 3), t] for x, z, c, t in places], arrets=arrets, pietons=dict(noeuds=pnn, aretes=pa, attente=arrets)), open(RAC + '/public/ville/reseau.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('tronçons', len(out), collections.Counter(e[0] for e in out), 'nœuds', len(nxy), 'feux', len(feux), 'piétons', len(pnn), len(pa), collections.Counter(e['type'] for e in pa), 'places', len(places), 'arrêts', len(arrets), os.path.getsize(RAC + '/public/ville/reseau.json') // 1024, 'Ko')
