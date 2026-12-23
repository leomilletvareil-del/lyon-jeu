"""Ce qui vit dehors, d'après les relevés : kiosques, marchés aux vrais jours, galeries et leurs boutiques -> public/ville/devantures/{kiosques,marches,galeries}.json
  python3 tools/devantures/rues_vives.py"""
import json, os, sys, math, glob, collections, pickle
import numpy as np, shapely
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facades import EQ, R
SOR = R + '/public/ville/devantures/'; r1 = lambda v: round(float(v), 1); r2 = lambda v: round(float(v), 2)
def pose(n, o): t = SOR + n + '.tmp'; json.dump(o, open(t, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(t, SOR + n)
def boite(g):
    """rectangle le plus serré : centre, cap du grand côté, longueur, largeur"""
    c = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords)[:4]; a, b = c[1] - c[0], c[2] - c[1]; (l, d), (p, _) = sorted(((np.hypot(*a), a), (np.hypot(*b), b)), key=lambda t: -t[0]); m = c.mean(0); return m, math.atan2(d[0], d[1]), l, p
def kiosques():
    X = {r['id']: r for r in pickle.load(open(EQ + 'registre.pkl', 'rb'))['commerces']}; L, out = {k['id']: k for k in pickle.load(open(EQ + 'kiosques.pkl', 'rb'))}, []; hors = {h['id'] for q in glob.glob(EQ + 'aff/s_*.json') for h in json.load(open(q))['hors'] if 'kiosque' in str(h.values())}; pris = set()
    for i in list(L) + sorted(hors):
        k, r = L.get(i, {}), X.get(i, {}); g = k.get('ge') or shapely.Point(r['x'], r['z']); 
        if i in pris: continue
        pris.add(i); e = dict(id=i, nom=k.get('nom') or r.get('nom') or '', cat=r.get('cat') or k.get('genre'), ho=r.get('ho') or '')
        if g.geom_type in ('Polygon', 'MultiPolygon'): m, cap, l, p = boite(g); e.update(x=r2(m[0]), z=r2(m[1]), cap=r2(cap), l=r2(l), p=r2(p), contour=[[r2(a), r2(b)] for a, b in np.array((g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda q: q.area)).exterior.coords)[:-1]])
        else: e.update(x=r2(g.x), z=r2(g.y))
        jumeau = next((o for o in out if math.hypot(o['x'] - e['x'], o['z'] - e['z']) < 4), None)
        if jumeau is None: out.append(e)
        else: jumeau['nom'] = jumeau['nom'] or e['nom']; jumeau['ho'] = jumeau['ho'] or e['ho']
    return out
def marches():
    out = []
    for m in pickle.load(open(EQ + 'marches.pkl', 'rb')):
        g = m['aire']; P = [g] if g.geom_type == 'Polygon' else list(g.geoms); G = sorted({j.split(' - ')[1].lower() for j in m['jours'] if j.startswith('Oui') and ' - ' in j}); nom = m['nom'].split('/')[-1].split('_')[0].split(' - ')[0].strip(); out.append(dict(nom=nom, jours=[int(j.startswith('Oui')) for j in m['jours']], genre=G, surface=m['surface'], aires=[[[r1(a), r1(b)] for a, b in np.array(p.simplify(.4).exterior.coords)[:-1]] for p in P]))
    return out
def galeries():
    G = collections.defaultdict(list)
    for r in pickle.load(open(EQ + 'registre.pkl', 'rb'))['commerces']:
        if r.get('lieu') == 'galerie' and r['etat'] == 'ouvert' and r.get('nom'): G[r.get('galerie') or 'galerie'].append(dict(nom=r['nom'], cat=r['cat'], x=r1(r['x']), z=r1(r['z']), niveau=r.get('niveau'), ho=r.get('ho') or '', conf={'sur': 2, 'probable': 1}.get(r['conf'], 0)))
    return [dict(nom=k, commerces=v) for k, v in sorted(G.items(), key=lambda t: -len(t[1]))]
if __name__ == '__main__':
    K, M, G = kiosques(), marches(), galeries(); pose('kiosques.json', dict(v=1, kiosques=K)); pose('marches.json', dict(v=1, marches=M)); pose('galeries.json', dict(v=1, galeries=G)); print(len(K), 'kiosques,', len(M), 'marchés,', [(g['nom'], len(g['commerces'])) for g in G][:20])
