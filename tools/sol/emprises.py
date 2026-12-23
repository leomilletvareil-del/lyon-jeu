"""Emprises au sol des immeubles de la maquette 2018 (surfaces 'G', sinon toits) -> eq_rues/emprises.pkl : liste de (polygone, hauteur, y du pied)"""
import pickle, glob, gc, sys
from commun import *
out, vus = [], set()
fait = []
for f in sorted(glob.glob(RAW + 'pkl/bati_?.pkl')):
    gc.disable(); L = pickle.load(open(f, 'rb')); gc.enable(); n = 0; fait.append(f[-5])
    for o in L:
        S = o['surfs']
        if not S: continue
        a = np.concatenate([s['rings'][0] for s in S]); lo, hi = a.min(0), a.max(0)
        if hi[0] < X0 - 50 or lo[0] > X1 + 50 or hi[2] < Z0 - 50 or lo[2] > Z1 + 50: continue
        cle = tuple(np.round(np.r_[lo, hi], 1))
        if cle in vus: continue
        vus.add(cle)
        T = 'G' if any(s['t'] == 'G' for s in S) else 'R'
        P = []
        for s in S:
            if s['t'] != T: continue
            p = Polygon(s['rings'][0][:, [0, 2]], [r[:, [0, 2]] for r in s['rings'][1:]])
            if not p.is_valid: p = p.buffer(0)
            if p.area > 0.02: P.append(p)
        if not P: continue
        u = shapely.union_all(P, grid_size=0.01).buffer(0.02).buffer(-0.02)
        out.append((u, float(hi[1] - lo[1]), float(lo[1] - Y0))); n += 1
    print(f[-10:], len(L), n, flush=True); del L; gc.collect()
# hors des arrondissements lus : bâtiments OpenStreetMap
couv = shapely.union_all([p for p, h, y in out]).buffer(0)
t = shapely.STRtree([p for p, h, y in out]); n = 0
for p, g, c in osm():
    if 'building' in p and p['building'] != 'no' and 'Poly' in g.geom_type and g.intersects(ZONE) and p.get('location') != 'underground' and g.area > 12 and p['building'] not in ('houseboat',):
        c_ = g.representative_point()
        # seulement dans les quartiers sans maquette
        k = t.query(g.buffer(1)); 
        if len(k) == 0 and (c_.x > 520 or 'tout' in sys.argv): out.append((g, 15.0, float('nan'))); n += 1
print('OSM :', n, 'total', len(out)); pickle.dump(dict(l=out, arr=fait), open(EQ + 'emprises.pkl', 'wb'), protocol=4)
