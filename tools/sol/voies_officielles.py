"""Ce que la Métropole sait de chaque voie d'OpenStreetMap, pour le réseau de toute la ville (fait par l'équipe JEU, src/jeu/donnees/reseau_ville.py).
usage : voies_officielles.py  -> /home/claude/raw/eq_rues/voies_officielles.pkl = {_id OpenStreetMap: dict(largeur m roulée, voies, vitesse km/h, zone 'Zone 30'|'Zone de rencontre'|'Aire Piétonne'|None, sens 'Double'|'Conforme'|'Inverse' par rapport au tracé OSM, decalage m du milieu roulé vers la droite du tracé, mesure True si levée au 10 cm)}"""
import os, pickle, glob, collections, time
import numpy as np, shapely
from shapely.geometry import LineString
from shapely.strtree import STRtree
EQ = '/home/claude/raw/eq_rues/'; SRC = EQ + 'src/'; T0 = time.time(); AUTO = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'busway', 'road', 'pedestrian'}
def nombre(v):
    try: return float(v)
    except (TypeError, ValueError): return None
V, O = {}, {}
for f in sorted(glob.glob(SRC + 'osm_*.pkl')):
    for p, k, A in pickle.load(open(f, 'rb')):
        if k == 'L' and (p.get('highway') or '').replace('_link', '') in AUTO and len(A[0]) > 1: V.setdefault(p['_id'], (p, np.asarray(A[0])))
for f in sorted(glob.glob(SRC + 'couches_*.pkl')):
    for p, k, A in pickle.load(open(f, 'rb')).get('chaussees', []):
        for a in A:
            if len(a) > 1: O.setdefault((p.get('codetroncon'), round(float(a[0][0])), round(float(a[0][1]))), (p, a))
O = list(O.values()); G = [LineString(a) for p, a in O]; T = STRtree(G); M = collections.defaultdict(list)
for f in glob.glob(EQ + 'plan/*.pkl'):
    for v in pickle.load(open(f, 'rb'))['voies']:
        if not v['pont']: M[v['p'].get('_id')].append((v['s'][-1], float(np.median(np.asarray(v['w']['left']) + np.asarray(v['w']['right']))), float(np.median(np.asarray(v['w']['right']) - np.asarray(v['w']['left'])) / 2)))
D = {}; n = collections.Counter()
for i, (p, c) in V.items():
    g = LineString(c); q = g.interpolate(.5, normalized=True); e = 1.; a, b = g.interpolate(max(g.length / 2 - e, 0)), g.interpolate(min(g.length / 2 + e, g.length)); t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1; best = None
    for k in T.query(q, 'dwithin', 8):
        h = G[k]; s = h.project(q); a, b = h.interpolate(max(s - e, 0)), h.interpolate(min(s + e, h.length)); u = np.array([b.x - a.x, b.y - a.y]); u /= np.hypot(*u) or 1; co = float(t @ u)
        if abs(co) > .85: best = min(best or (9e9,), (h.distance(q), int(k), co))
    d = {}
    if best:
        o = O[best[1]][0]; s = o.get('senscirculation'); s = s if s not in ('Conforme', 'Inverse') or best[2] > 0 else {'Conforme': 'Inverse', 'Inverse': 'Conforme'}[s]
        d = dict(largeur=nombre(o.get('largeurcirculeechaussee')) or nombre(o.get('largeurchaussee')), voies=nombre(o.get('nombrevoies')), vitesse=nombre(o.get('limitationvitesse')), zone=o.get('reglementationzca'), sens=s, decalage=0., mesure=False); n['officiel'] += 1
        ow = p.get('oneway'); osm = 'Conforme' if ow in ('yes', '1', 'true') else 'Inverse' if ow == '-1' else 'Double'; n['sens pareil' if osm == s else 'sens différent'] += s in ('Conforme', 'Inverse', 'Double')
    if i in M: l, w, de = max(M[i]); d = dict(d, largeur=round(w, 2), decalage=round(de, 2), mesure=True); n['mesuré'] += 1
    if d: D[i] = d
pickle.dump(D, open(EQ + 'voies_officielles.pkl.tmp', 'wb'), protocol=5); os.replace(EQ + 'voies_officielles.pkl.tmp', EQ + 'voies_officielles.pkl'); print(len(V), 'voies', len(D), 'renseignées', dict(n), round(time.time() - T0), 's')
