#!/usr/bin/env python3
"""Réseau de rues de TOUT Lyon -> public/assets/jeu/reseau.pk (clé « reseau », même forme que public/ville/reseau.json, sans les piétons ni le stationnement).
  centre : public/ville/reseau.json (équipe RUES, recalé sur les vraies chaussées), repris tel quel
  ailleurs : OpenStreetMap, déjà rangé par secteur dans /home/claude/raw/eq_rues/src/osm_I_J.pkl
Les deux se rejoignent aux carrefours du bord.  tools/verrou.sh --fond python3 src/jeu/donnees/reseau_ville.py      (2 min, 1 Go)
"""
import sys, os, json, pickle, glob, collections, time
import numpy as np, shapely
from shapely.geometry import LineString, Point, box
from shapely.strtree import STRtree
RAC = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..')); sys.path.insert(0, RAC + '/tools/ville'); import paquet
SRC = '/home/claude/raw/eq_rues/src/'; T0 = time.time(); dit = lambda *a: print(round(time.time() - T0), 's', *a, flush=True)
AUTO = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3, 'unclassified': 4, 'residential': 5, 'living_street': 6, 'service': 7, 'busway': 7}
LARGE = [7.4, 7.2, 6.8, 6.4, 6, 5.6, 5, 3.8, 6, 3]                      # chaussée à deux sens quand OpenStreetMap ne dit rien
BBX = box(-1250, -2150, 1150, 870); dm = lambda v: int(round(v * 10)); cle = lambda q: (round(float(q[0]), 2), round(float(q[1]), 2))
def nombre(s, d=None):
    try: return float(str(s).replace(',', '.').split(';')[0].split(' ')[0].replace('m', ''))
    except (ValueError, TypeError): return d
COUVERTS = {'5005981', '397868774'}   # quai Perrache, sous l'échangeur : « covered » dans OpenStreetMap, de vrais tunnels pour nous (LASER, 24 décembre)
def oui(p, k): return p.get(k) not in (None, 'no')
def dehors(p): return not oui(p, 'indoor') and p.get('tunnel') not in ('building_passage_', 'culvert') and p.get('location') != 'underground' and not oui(p, 'covered_')

R = json.load(open(RAC + '/public/ville/reseau.json')); names = list(R['names']); ni = {n: i for i, n in enumerate(names)}; nodes = [list(n) for n in R['nodes']]; E = [list(e) for e in R['e']]; feux = list(R['feux']); arrets = list(R['arrets']); signals = list(R['signals'])
def nid(n):
    n = n or ''
    if n not in ni: ni[n] = len(names); names.append(n)
    return ni[n]
vus = set(); V = []; SIG = []; BUS = []
for f in sorted(glob.glob(SRC + 'osm_*.pkl')):
    for p, t, L in pickle.load(open(f, 'rb')):
        i = p.get('_id'); h = p.get('highway')
        if str(i).lstrip('w') in COUVERTS: p = {**p, 'tunnel': 'yes'}
        if not h or i in vus: continue
        if t == 'P':
            vus.add(i)
            if h == 'traffic_signals': SIG.append((p, L[0][0]))
            elif h == 'bus_stop': BUS.append((p, L[0][0]))
        elif t == 'L':
            b = h.replace('_link', ''); ty = AUTO.get(b)
            if ty is None and h == 'pedestrian' and p.get('area') != 'yes': ty = 8
            if ty is None and h in ('footway', 'cycleway', 'path') and oui(p, 'bridge'): ty = 9
            if ty is None or not dehors(p) or (ty == 7 and (p.get('service') in ('parking_aisle', 'driveway', 'drive-through', 'emergency_access') or p.get('access') in ('private', 'no'))): continue
            if ty == 0 and p.get('access') in ('no', 'private'): continue
            vus.add(i); V += [(ty, p, c) for c in L if len(c) > 1]
dit('voies', len(V), 'feux', len(SIG), 'arrêts', len(BUS))
cnt = collections.Counter()
for t, p, c in V:
    for k, q in enumerate(c): cnt[cle(q)] += 2 if k in (0, len(c) - 1) else 1
# nœuds du centre, pour s'y raccrocher
N0 = np.array(nodes, float) * [.1, -.1]; ar0 = STRtree(shapely.points(N0)); nk = {}; dejac = 0
def noeud(q):
    global dejac
    k = cle(q)
    if k not in nk:
        i = None
        if BBX.buffer(160).contains(Point(q)):
            c = ar0.query_nearest(Point(q), max_distance=5.5)
            if len(c): i = int(c[0]); dejac += 1
        if i is None: i = len(nodes); nodes.append([dm(q[0]), dm(-q[1])])
        nk[k] = i
    return nk[k]
axes = {}
for t, p, c in V:
    ow = p.get('oneway'); o = 1 if ow in ('yes', '1', 'true') or p.get('junction') in ('roundabout', 'circular') or p.get('highway') in ('motorway', 'motorway_link') and ow != 'no' else 0; inv = ow == '-1'; o = 1 if inv else o
    if o and p.get('oneway:motor_vehicle') == 'no': o = 0
    lanes = int(nombre(p.get('lanes'), 0) or 0); w = nombre(p.get('width')) or (lanes * 3.15 + (.6 if lanes > 1 else .9) if lanes else LARGE[t] * (.62 if o and t <= 7 else 1)); w = min(max(w, 2.6 if t == 9 else 3.2), 18)
    de = 0
    for i in range(1, len(c)):
        if cnt[cle(c[i])] > 1 or i == len(c) - 1:
            q = c[de:i + 1]; de = i; g = LineString(q)
            if g.length < .5 or (g.intersects(BBX) and not (oui(p, 'tunnel') and t <= 5)): continue   # le réseau du centre n'a pas les tunnels : ils viennent d'ici
            pts = np.array(g.simplify(.15).coords)
            if inv: pts = pts[::-1]
            a, b = noeud(pts[0]), noeud(pts[-1])
            if a == b and g.length < 12: continue
            pts[0] = np.array(nodes[a]) * [.1, -.1]; pts[-1] = np.array(nodes[b]) * [.1, -.1]; axes[len(E)] = LineString(pts); E.append([t, nid(p.get('name') or p.get('ref')), o, lanes, dm(w), int(oui(p, 'bridge')), a, b, [dm(v) for x, z in pts for v in (x, -z)]] + ([1] if oui(p, 'tunnel') else []))
dit('tronçons', len(E), 'dont centre', len(R['e']), 'raccords', dejac)
# un seul morceau pour les voitures : ce qui n'est pas relié au reste devient piéton ou disparaît
par = list(range(len(nodes)))
def rac(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for e in E:
    if e[0] <= 7: par[rac(e[6])] = rac(e[7])
T = collections.Counter(rac(e[6]) for e in E if e[0] <= 7); gros = T.most_common(1)[0][0]; isoles = sum(v for k, v in T.items() if k != gros); garde = [i for i, e in enumerate(E) if e[0] > 7 or i < len(R['e']) or rac(e[6]) == gros]; nv = {i: k for k, i in enumerate(garde)}; E = [E[i] for i in garde]; axes = {nv[i]: g for i, g in axes.items() if i in nv}
dit('îlots retirés', isoles, 'reste', len(E))
auto = [i for i in axes if E[i][0] <= 7]; at = STRtree([axes[i] for i in auto])
for p, q in SIG:
    P = Point(q)
    if BBX.contains(P): continue
    c = at.query_nearest(P, max_distance=4)
    if not len(c): continue
    k = auto[int(c[0])]; g = axes[k]; s = g.project(P); u = g.interpolate(max(s - 1, 0)); v = g.interpolate(min(s + 1, g.length)); d = np.array([v.x - u.x, v.y - u.y]); d /= np.hypot(*d) or 1; x, z = g.interpolate(s).coords[0]
    di = p.get('traffic_signals:direction') or p.get('direction'); feux.append(dict(id=len(feux), x=round(x, 2), z=round(z, 2), e=k, s=round(s, 1), t=[round(float(d[0]), 3), round(float(d[1]), 3)], sens=[1] if E[k][2] else [1] if di == 'forward' else [-1] if di == 'backward' else [1, -1], passage=False))
for p, q in BUS:
    if BBX.contains(Point(q)): continue
    c = at.query_nearest(Point(q), max_distance=16)
    if not len(c): continue
    g = axes[auto[int(c[0])]]; r = g.interpolate(g.project(Point(q))); arrets.append(dict(x=round(float(q[0]), 2), z=round(float(q[1]), 2), cap=round(float(np.arctan2(r.x - q[0], r.y - q[1])), 2), type='arret', nom=p.get('name', ''), abri=int(p.get('shelter') == 'yes')))
ut = sorted({n for e in E for n in (e[6], e[7])}); re_ = {n: i for i, n in enumerate(ut)}
for e in E: e[6], e[7] = re_[e[6]], re_[e[7]]
nodes = [nodes[n] for n in ut]
S = RAC + '/public/assets/jeu/reseau.pk'; paquet.ecrit(S + '.tmp', {'reseau': (dict(v=6, e=E, nodes=nodes, names=names, signals=[], feux=feux, arrets=arrets), 'json.gz')}); os.replace(S + '.tmp', S)
xs = np.array(nodes) * [.1, -.1]; dit('écrit', S, round(os.path.getsize(S) / 1e6, 2), 'Mo,', len(E), 'tronçons,', len(nodes), 'nœuds,', len(feux), 'feux,', len(arrets), 'arrêts, étendue', xs.min(0).round(), xs.max(0).round(), collections.Counter(e[0] for e in E))
