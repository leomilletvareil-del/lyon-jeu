"""Place le mobilier urbain (positions d'OpenStreetMap, compléments calculés) -> public/ville/sol/mobilier.pk
json 'objets' : {modele: [n, début]} et tableau 'inst' : float32 x, y, z, cap ; 'feux', 'panneaux', 'plaques' en json."""
import pickle, json, collections, zlib
from scipy.spatial import cKDTree
from surfaces_outils import *
import paquet
from maillage import prepare, bil
from marquages_outils import Axe
O = osm(); M = prepare(); D = M.C; voies = D['voies']; B = M.bati; R = json.load(open(RAC + '/public/ville/reseau.json')); H = lambda *a: zlib.crc32(repr(a).encode()) / 2**32
J = JEU.buffer(100); vt = shapely.STRtree([v['g'] for v in voies]); shapely.prepare(B); CH = D['chaussee']; shapely.prepare(CH); Bb = B.boundary; Bs = shapely.STRtree(shapely.get_parts(shapely.segmentize(Bb, 200)))
INST = collections.defaultdict(list); pris = []
def y(x, z): return float(M.surface([x], [z])[0])
def sur_pont(x, z): p = M.p1[int(round(z - Z0)), int(round(x - X0))]; return None if np.isnan(p) else float(p)
def pose(nom, x, z, cap, dy=0.0, pont=False):
    if not J.contains(Point(x, z)): return False
    h = sur_pont(x, z) if pont else None; INST[nom].append((x, (h if h is not None else y(x, z)) + dy, z, cap)); return True
def rue(x, z):
    """voie la plus proche : (voie, abscisse, direction, vers la rue)"""
    k = int(vt.nearest(Point(x, z))); v = voies[k]; s = v['g'].project(Point(x, z)); q, t = Axe(v)(s); d = np.array([q[0] - x, q[1] - z]); l = np.hypot(*d); return v, s, t, (d / l if l > .05 else np.array([-t[1], t[0]])), l
def cap(d): return float(np.arctan2(d[0], d[1]))
def hors(x, z, m=.45):
    """écarte un objet de la chaussée"""
    p = Point(x, z)
    if B.contains(p): return None
    if CH.contains(p):
        q = CH.boundary.interpolate(CH.boundary.project(p)); d = np.array([q.x - x, q.y - z]); l = np.hypot(*d)
        if l > 2.5 or l < 1e-6: return None
        x, z = q.x + d[0] / l * m, q.y + d[1] / l * m
    return x, z
def quartier(x, z): return 'vieux' if x < -230 and z > -1050 and z < 250 else 'centre' if -260 < x < 520 and z < 420 and z > -1250 else 'pentes' if z <= -1250 else 'autre'
# ---------- lampadaires ----------
lam = []; SIMPLE = {'waste_basket': 'corbeille', 'vending_machine': None, 'post_box': 'boite_lettres', 'drinking_water': 'fontaine'}
def lampe(x, z, p):
    m = p.get('lamp_mount', '') + p.get('support', ''); he = nombre(p.get('height')) or nombre(p.get('est_height')) or 0
    if 'ground' in m or 'wall' in m or (he and he < 2): return
    q = hors(x, z)
    if q is None: return
    v, s, t, d, l = rue(*q); eau_ = M.eauT.query(Point(*q), 'dwithin', 28).size > 0; Q_ = quartier(*q)
    nom = 'mat_crosse' if 'bent' in m or he >= 7 or (v['t'] <= 2 and l < 9 and not eau_ and Q_ != 'vieux') else 'candelabre_double' if eau_ and l < 12 else 'candelabre' if Q_ in ('centre', 'vieux') else 'mat_place' if he and he <= 5 else 'mat_crosse' if l < 9 else 'mat_place'
    if pose(nom, *q, cap(d)): lam.append(q)
for p, g, c in O:
    if g.geom_type == 'Point' and p.get('highway') == 'street_lamp' and dehors(p): lampe(g.x, g.y, p)
nr = len(lam)
# consoles sur façade dans les rues sans lampadaire relevé
T = cKDTree(np.array(lam)); aj = []
lignes_ = [(v['g'], v['t']) for v in voies if v['t'] in (2, 3, 4, 5, 6) and not v['pont']] + [(g, 8) for p, g, c in O if g.geom_type == 'LineString' and p.get('highway') == 'pedestrian' and dehors(p) and not pont(p)]
for g, t_ in lignes_:
    if not g.intersects(J): continue
    s = 8 + 6 * H(g.length)
    while s < g.length:
        q = g.interpolate(s); a, b = g.interpolate(max(s - 1, 0)), g.interpolate(min(s + 1, g.length)); s += 24
        if T.query([q.x, q.y])[0] < 17 or (aj and cKDTree(np.array(aj[-60:])).query([q.x, q.y])[0] < 16): continue
        t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1; best = None
        for sg in (1, -1):
            n = np.array([-t[1], t[0]]) * sg; r = LineString([(q.x, q.y), (q.x + n[0] * 14, q.y + n[1] * 14)]).intersection(Bb) if False else None
            f = float(libre(B, np.array([q.x]), np.array([q.y]), np.array([n[0]]), np.array([n[1]]), 14)[0])
            if f < 13.5 and (best is None or f < best[0] - 1.5): best = (f, n)
        if best:
            f, n = best; pt = Point(q.x + n[0] * f, q.y + n[1] * f); i = Bs.nearest(pt); sg_ = Bs.geometries[i]; w = sg_.interpolate(sg_.project(pt)); x, z = w.x - n[0] * .02, w.y - n[1] * .02
            if pose('console', x, z, cap(-n), 5.2): aj.append((q.x, q.y))
print('lampadaires relevés', nr, 'consoles ajoutées', len(aj))
# ---------- objets ponctuels ----------
def banc_cap(x, z, p):
    d = p.get('direction')
    try: return np.pi - np.radians(float(d))
    except (TypeError, ValueError): pass
    i = Bs.query_nearest(Point(x, z), max_distance=7)
    if len(i): g = Bs.geometries[i[0]]; w = g.interpolate(g.project(Point(x, z))); return cap((x - w.x, z - w.y))
    v, s, t, d, l = rue(x, z); return cap(d) if l > 6 else cap(-d)
attente = []
for p, g, c in O:
    if 'Point' != g.geom_type and p.get('amenity') not in ('toilets',) or not dehors(p) or p.get('level', '0') not in ('0', '0;1'): continue
    ce = g.centroid; x, z = ce.x, ce.y
    if not J.contains(ce): continue
    a = p.get('amenity'); nom = None; k = None
    if a == 'bench':
        nom = 'banc_pierre' if p.get('material') in ('stone', 'concrete', 'granite') else 'banc' if p.get('backrest') != 'no' else 'banc_droit'
        if CH.contains(ce) or B.contains(ce): continue
        k = banc_cap(x, z, p); pose(nom, x, z, k, pont=True); attente.append(dict(x=round(x, 2), z=round(z, 2), cap=round(k, 2), type='banc')); continue
    elif a == 'waste_basket': nom = 'corbeille'
    elif a == 'vending_machine' and p.get('vending') == 'parking_tickets': nom = 'horodateur'
    elif a == 'post_box' and p.get('post_box:type') != 'wall' and p.get('indoor') != 'yes': nom = 'boite_lettres'
    elif a == 'drinking_water' and p.get('indoor') != 'yes': nom = 'fontaine'
    elif a == 'recycling' and p.get('recycling:glass_bottles') == 'yes' and p.get('recycling_type') == 'container': nom = 'silo'
    elif a == 'toilets' and p.get('access') == 'yes' and p.get('building') is None and 'level' not in p: nom = 'sanisette'
    elif p.get('emergency') == 'fire_hydrant' and p.get('fire_hydrant:type') != 'underground': nom = 'borne_incendie'
    elif p.get('man_made') == 'street_cabinet' and p.get('location') != 'underground' and H(x) < .75: nom = 'armoire'
    elif p.get('advertising') == 'column': nom = 'colonne'
    elif p.get('advertising') in ('poster_box', 'board', 'screen') and p.get('support', '') in ('', 'ground', 'pole', 'street_furniture'): nom = 'sucette'
    elif p.get('shop') == 'kiosk' or p.get('building') == 'kiosk': nom = 'kiosque'
    elif p.get('barrier') == 'bollard': nom = 'borne_pierre' if p.get('material') in ('stone', 'granite', 'concrete') else 'potelet'; pose(nom, x, z, 0); continue
    elif p.get('highway') == 'bus_stop':
        q = hors(x, z)
        if q is None: continue
        v, s, t, d, l = rue(*q)
        if p.get('shelter') == 'yes':
            e = -d * .9; f = Point(q[0] + e[0], q[1] + e[1])
            if B.distance(f) > 1.0 and not CH.intersects(f.buffer(1.0)): pose('abribus', f.x, f.y, cap(d)); continue
        pose('poteau_arret', *q, cap(d) + np.pi / 2); continue
    elif p.get('railway') == 'subway_entrance' and p.get('highway') != 'elevator': nom = 'totem_metro'
    elif a == 'bicycle_parking' and p.get('covered') != 'yes':
        n = min(12, max(1, int((nombre(p.get('capacity'), 6) or 6) / 2))); q = hors(x, z)
        if q is None: continue
        v, s, t, d, l = rue(*q); sur = l < 8
        for i in range(n):
            o = np.array(q) + t * (i - (n - 1) / 2) * .95
            if not B.contains(Point(*o)): pose('arceau', *o, cap(d) + np.pi / 2)
        continue
    elif a == 'bicycle_rental':
        n = min(18, int(nombre(p.get('capacity'), 16) or 16)); v, s, t, d, l = rue(x, z); 
        for i in range(n):
            o = np.array([x, z]) + t * (i - (n - 1) / 2) * .82
            if not B.contains(Point(*o)) and H(x, i) < .72: pose('velo_station', *o, cap(d) + np.pi if l < 10 else cap(d))
        continue
    if nom is None: continue
    q = hors(x, z)
    if q is None: continue
    v, s, t, d, l = rue(*q); w = Bs.query_nearest(Point(*q), max_distance=1.4); k = cap(d)
    if nom == 'corbeille' and l < 7: k = cap(-d)
    if len(w) and nom in ('armoire', 'horodateur', 'boite_lettres'): g_ = Bs.geometries[w[0]]; e = g_.interpolate(g_.project(Point(*q))); k = cap((q[0] - e.x, q[1] - e.y))
    if nom in ('sanisette', 'kiosque', 'silo', 'colonne') and B.distance(Point(*q)) < 1.4: continue
    pose(nom, *q, k)
# ---------- potelets aux passages ----------
np_ = 0
for t in D['traversees']:
    v = voies[t['voie']]
    if v['t'] > 6 or v['pont'] or t['p'].get('crossing') == 'unmarked': continue
    for b in t['bouts']:
        if H(b[0], b[1]) > .62: continue
        u = b - t['o']; n = np.array([-t['t'][1], t['t'][0]]); u = n * np.sign(u @ n)
        for e in (-4.6, -3.2, -1.8, 1.8, 3.2, 4.6):
            o = b + t['t'] * e + u * .1; q = CH.boundary.interpolate(CH.boundary.project(Point(*o))) if False else None
            z0 = Point(*(o + u * .35)); 
            if CH.contains(z0) or CH.contains(Point(*(o + u * .75))) or B.distance(z0) < 1.0 or CH.distance(z0) > 1.1: continue
            pose('potelet', z0.x, z0.y, 0); np_ += 1
print('potelets', np_)
# ---------- feux ----------
E = R['e']; feux = []
for f in R['feux']:
    for sg in f['sens']:
        t = np.array(f['t']) * sg; n = np.array([-t[1], t[0]]); o = np.array([f['x'], f['z']]); q = None
        for r in np.arange(.6, 9, .3):                                       # premier point hors chaussée à droite du sens de marche
            if not CH.contains(Point(*(o + n * r))): q = o + n * (r + .5); break
        if q is None or B.contains(Point(*q)): continue
        pt = sur_pont(*o); 
        if not J.contains(Point(*q)): continue
        k = cap(-t); feux.append([f['id'], round(q[0], 2), round((pt + .13) if pt is not None else y(*q), 2), round(q[1], 2), round(k, 3)])
# ---------- panneaux ----------
PAN = []
def panneau(code, x, z, k, h=2.1, larg=.65):
    q = hors(x, z, .35)
    if q is None or not J.contains(Point(*q)) or B.distance(Point(*q)) < .3: return
    PAN.append([code, round(q[0], 2), round(y(*q), 2), round(q[1], 2), round(k, 3), h, larg])
nd = collections.defaultdict(list)
for k, v in enumerate(voies):
    for i, q in enumerate(v['c']): nd[q].append((k, i))
for p, g, c in O:
    if g.geom_type != 'Point' or p.get('highway') not in ('stop', 'give_way') or g.coords[0][:2] not in nd: continue
    k, i = nd[g.coords[0][:2]][0]; v = voies[k]; s = v['s'][i]; A = Axe(v); av = p.get('direction') != 'backward' if p.get('direction') else (v['sens'] or s > v['s'][-1] / 2)
    if v['pont']: continue
    o, t = A(s); t = t if av else -t; n = np.array([-t[1], t[0]]); w = A.w(s, 'right' if av else 'left'); panneau('stop' if p['highway'] == 'stop' else 'cedez', *(o + n * (w + .5)), cap(-t), 2.15, .75)
for k, v in enumerate(voies):
    if v['pont'] or v['t'] > 6: continue
    A = Axe(v); L = v['s'][-1]
    ex = [len([1 for a, _ in nd[v['c'][i]] if a != k and voies[a]['t'] <= 6]) >= 1 for i in (0, -1)]
    if v['sens'] and L > 18 and v['p'].get('name'):
        if ex[1] and len(nd[v['c'][-1]]) >= 3 and H(k, 1) < .75: o, t = A(L - 7); panneau('interdit', *(o + np.array([t[1], -t[0]]) * (A.w(L - 7, 'left') + .5)), cap(t), 2.15, .65)
        if ex[0] and len(nd[v['c'][0]]) >= 3 and H(k, 2) < .4: o, t = A(8); panneau('unique', *(o + np.array([-t[1], t[0]]) * (A.w(8, 'right') + .5)), cap(-t), 2.15, .55)
    if L > 40 and H(k, 3) < .3: o, t = A(14); panneau('zone30' if H(k, 4) < .6 else 'stationnement', *(o + np.array([-t[1], t[0]]) * (A.w(14, 'right') + .5)), cap(-t), 2.1, .6)
for t in D['traversees'][::5]:
    v = voies[t['voie']]
    if v['t'] <= 3 and not v['pont'] and t['bouts']: b = t['bouts'][0]; u = b - t['o']; u /= np.hypot(*u) or 1; panneau('pieton', *(b + t['t'] * 3 + u * .5), cap(-t['t']), 2.1, .6)
for p in pickle.load(open(EQ + 'places.pkl', 'rb')):
    if p[3] in 'hl': v, s, t, d, l = rue(p[0], p[1]); q = np.array(p[:2]) - d * 1.6 + t * 2.4; panneau('handicap' if p[3] == 'h' else 'livraison', *q, cap(-t if v['sens'] else d), 2.0, .5)
# ---------- plaques de rue ----------
PL, vus = [], {}
def plaque(nm, q, t, large):
    for sg in (1, -1):
        n = np.array([-t[1], t[0]]) * sg; f = float(libre(B, np.array([q[0]]), np.array([q[1]]), np.array([n[0]]), np.array([n[1]]), 16)[0])
        if f > 15: continue
        w = Point(*(q + n * f)); i = Bs.nearest(w); g = Bs.geometries[i]; s = g.project(w); e = g.interpolate(s); a, b = g.interpolate(max(s - .4, 0)), g.interpolate(min(s + .4, g.length)); m = np.array([b.x - a.x, b.y - a.y]); l = np.hypot(*m)
        if l < .3 or abs((m / l) @ t) < .85: continue
        m = np.array([-m[1], m[0]]) / l; m = m if m @ -n > 0 else -m; k = (nm, round(e.x / 14), round(e.y / 14))
        if k in vus: continue
        vus[k] = 1; PL.append([nm, round(e.x + m[0] * .03, 2), round(y(e.x + m[0] * .6, e.y + m[1] * .6) + 2.75, 2), round(e.y + m[1] * .03, 2), round(cap(m), 3)])
from collections import defaultdict
VOI = [(v['p'].get('name'), v['g'], v['c']) for v in voies if v['p'].get('name') and not v['pont']] + [(p['name'], g, c) for p, g, c in O if p.get('name') and g.geom_type == 'LineString' and p.get('highway') in ('pedestrian', 'steps') and dehors(p) and not pont(p)]
cz = collections.Counter(q for _, _, c in VOI for q in set(c))
for nm, g, c in VOI:
    if not g.intersects(J) or g.length < 12: continue
    for d_, ok in ((min(9, g.length / 3), cz[c[0]] > 1), (g.length - min(9, g.length / 3), cz[c[-1]] > 1)):
        if not ok: continue
        q = g.interpolate(d_); a, b = g.interpolate(max(d_ - 1, 0)), g.interpolate(min(d_ + 1, g.length)); t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1; plaque(nm, np.array([q.x, q.y]), t, 0)
def arr(x, z): return next((n for n, g in ARR if g.contains(Point(x, z))), 1)
obj, tab, n = {}, [], 0
for k, l in INST.items(): obj[k] = [n, len(l)]; tab += l; n += len(l)
paquet.ecrit(RAC + '/public/ville/sol/mobilier.pk', {'objets': (obj, 'json'), 'inst': (np.array(tab, np.float32), 'bin.gz'), 'feux': (feux, 'json.gz'), 'panneaux': (PAN, 'json.gz'), 'plaques': (PL, 'json.gz'), 'bancs': (attente, 'json.gz')})
print({k: len(l) for k, l in INST.items()}, 'feux', len(feux), 'panneaux', len(PAN), 'plaques', len(PL), os.path.getsize(RAC + '/public/ville/sol/mobilier.pk') // 1024, 'Ko')
