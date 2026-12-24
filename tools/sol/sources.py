"""Range toutes les sources de la ville par secteur de 512 m (marge de 60 m), pour que chaque secteur se fabrique seul.
usage : sources.py osm | bati | pcrs [arr…] | couches     (chacun refait sa part)
-> eq_rues/src/osm_I_J.pkl   liste de (propriétés, type, coordonnées x z)     type : P point, L ligne, A surface (liste d'anneaux par morceau)
   eq_rues/src/bati_I_J.pkl  liste de (anneaux, hauteur, y du pied)
   eq_rues/src/pcrs_I_J.npz  mêmes clés que eq_rues/pcrs/a<arr>.npz, sans doublon
   eq_rues/src/couches_I_J.pkl {couche: [(propriétés, type, coordonnées)]}
   eq_rues/src/secteurs.json  liste des secteurs de Lyon, du centre vers les bords"""
import sys, os, json, pickle, collections, glob, gc, time
import numpy as np
from pyproj import Transformer
RAW = '/home/claude/raw/'; EQ = RAW + 'eq_rues/'; SRC = EQ + 'src/'; OF = RAW + 'officiel/'
OX, OY = 1842511.1137, 5174721.0176; X0, Z0, C, MARGE = -1280, -2176, 512, 60
def secteurs():
    f = SRC + 'secteurs.json'
    if os.path.exists(f): return [tuple(q) for q in json.load(open(f))]
    import shapely; from shapely.geometry import shape, box
    os.makedirs(SRC, exist_ok=True); d = json.load(open(OF + 'arrondissements.geojson')); v = shapely.union_all([shape(q['geometry']).buffer(0) for q in d['features']]); v = shapely.transform(v, lambda c: np.stack([c[:, 0] - OX, OY - c[:, 1]], 1)); x0, z0, x1, z1 = v.bounds; L = []
    for I in range(int((x0 - X0) // C), int((x1 - X0) // C) + 1):
        for J in range(int((z0 - Z0) // C), int((z1 - Z0) // C) + 1):
            b = box(X0 + I * C, Z0 + J * C, X0 + I * C + C, Z0 + J * C + C)
            if v.intersection(b).area > 4000: L.append((I, J))
    L.sort(key=lambda q: np.hypot(X0 + q[0] * C + C / 2 - 40, Z0 + q[1] * C + C / 2 + 560)); json.dump(L, open(f, 'w')); return L
def boite(a): return a[:, 0].min(), a[:, 1].min(), a[:, 0].max(), a[:, 1].max()
def cases(b, S):
    for I in range(int(np.floor((b[0] - MARGE - X0) / C)), int(np.floor((b[2] + MARGE - X0) / C)) + 1):
        for J in range(int(np.floor((b[1] - MARGE - Z0) / C)), int(np.floor((b[3] + MARGE - Z0) / C)) + 1):
            if (I, J) in S: yield I, J
def ecrit(o, f): pickle.dump(o, open(f + '.tmp', 'wb'), protocol=5); os.replace(f + '.tmp', f)
class Tas:
    """accumule par secteur, vide sur disque par paquets pour rester léger"""
    def __init__(s, nom, S): s.nom = nom; s.S = set(S); s.d = collections.defaultdict(list); s.n = 0; [os.remove(f) for f in glob.glob(f'{SRC}{nom}_*.part')]
    def met(s, k, o):
        s.d[k].append(o); s.n += 1
        if s.n > 400000: s.vide()
    def vide(s):
        for (I, J), l in s.d.items():
            with open(f'{SRC}{s.nom}_{I}_{J}.part', 'ab') as f: pickle.dump(l, f, protocol=5)
        s.d.clear(); s.n = 0; gc.collect()
    def fin(s, forme=lambda l: l):
        s.vide()
        for I, J in s.S:
            f = f'{SRC}{s.nom}_{I}_{J}'; l = []
            if os.path.exists(f + '.part'):
                with open(f + '.part', 'rb') as q:
                    while True:
                        try: l += pickle.load(q)
                        except EOFError: break
                os.remove(f + '.part')
            ecrit(forme(l), f + '.pkl')
def osm():
    S = secteurs(); T = Tas('osm', S); tr = Transformer.from_crs(4326, 3946, always_xy=True); lot = []; t0 = time.time(); n = 0
    def vide():
        if not lot: return
        c = np.concatenate([a for _, _, L in lot for a in L]); X, Y = tr.transform(c[:, 0], c[:, 1]); c = np.stack([X - OX, OY - Y], 1); i = 0
        for p, t, L in lot:
            A = []
            for a in L: A.append(c[i:i + len(a)]); i += len(a)
            b = boite(np.concatenate(A))
            for k in cases(b, T.S): T.met(k, (p, t, A))
        lot.clear()
    for l in open(RAW + 'osm/lyon_entier.geojsonseq', encoding='utf-8'):
        l = l.strip().lstrip('\x1e')
        if not l: continue
        f = json.loads(l); p, g = f['properties'], f['geometry']; p['_id'] = str(f.get('id', '')); t, c = g['type'], g['coordinates']; n += 1
        if t == 'Point': o = ('P', [[c]])
        elif t == 'LineString': o = ('L', [c])
        elif t == 'Polygon': o = ('A', c)
        elif t == 'MultiPolygon': o = ('A', [r for q in c for r in q]); p['_m'] = [len(q) for q in c]
        elif t == 'MultiLineString': o = ('L', c)
        else: continue
        lot.append((p, o[0], [np.asarray([q[:2] for q in r], float) for r in o[1]]))
        if len(lot) > 20000: vide(); print(n, round(time.time() - t0), 's', flush=True)
    vide(); T.fin(); print('osm', n, round(time.time() - t0), 's')
def bati():
    import shapely; from shapely.geometry import Polygon
    S = secteurs(); T = Tas('bati', S); vus = set()
    for f in sorted(glob.glob(RAW + 'pkl/bati_?.pkl')):
        gc.disable(); L = pickle.load(open(f, 'rb')); gc.enable(); n = 0
        for o in L:
            F = o['surfs']
            if not F: continue
            a = np.concatenate([s['rings'][0] for s in F]); lo, hi = a.min(0), a.max(0); cle = tuple(np.round(np.r_[lo, hi], 1))
            if cle in vus: continue
            ks = list(cases((lo[0], lo[2], hi[0], hi[2]), T.S))
            if not ks: continue
            vus.add(cle); t = 'G' if any(s['t'] == 'G' for s in F) else 'R'; P = []
            for s in F:
                if s['t'] != t: continue
                p = Polygon(s['rings'][0][:, [0, 2]], [r[:, [0, 2]] for r in s['rings'][1:]]); p = p if p.is_valid else p.buffer(0)
                if p.area > .02: P.append(p)
            if not P: continue
            u = shapely.union_all(P, grid_size=.01).buffer(.02).buffer(-.02); n += 1
            for q in getattr(u, 'geoms', [u]):
                if q.is_empty or q.area < .5: continue
                r = [np.asarray(q.exterior.coords)[:, :2]] + [np.asarray(i.coords)[:, :2] for i in q.interiors]
                for k in ks: T.met(k, (r, float(hi[1] - lo[1]), float(lo[1] - 168.0)))
        print(f[-10:], len(L), n, flush=True); del L; gc.collect()
    T.fin()
def pcrs(arr=None):
    S = secteurs(); vus = set(); D = collections.defaultdict(lambda: collections.defaultdict(list)); PT = collections.defaultdict(lambda: collections.defaultdict(list)); RES = {}
    for f in sorted(glob.glob(EQ + 'pcrs/a?.npz')):
        d = np.load(f); R = [str(r) for r in d['reseaux']]; Sx = set(S)
        for k in d.files:
            if not k.endswith('_c'): continue
            n = k[:-2]; c, o, at = d[k], d[n + '_o'], d[n + '_a']
            for i in range(len(at)):
                a = c[o[i]:o[i + 1]]; h = (n, len(a), *np.round(np.r_[a[0, :2], a[-1, :2], a[len(a) // 2, :2]] * 20).astype(int).tolist()); h2 = (n, len(a), *h[4:6], *h[2:4], *h[6:])
                if h in vus or h2 in vus: continue
                vus.add(h); t = int(at[i])
                if n == 'affe': t = t // 64 * 64 + RES.setdefault(R[t % 64], len(RES))
                for q in cases(boite(a), Sx): D[q][n].append((a, t))
        for n in ('leve', 'arbre', 'affp', 'habp'):
            if n not in d.files: continue
            a = d[n]; at = d[n + '_a'].astype(int).copy()
            if n == 'affp': m = np.array([RES.setdefault(r, len(RES)) for r in R]); at = at // 64 * 64 + m[at % 64]
            _, u = np.unique(np.round(a[:, :2] * 20).astype(np.int64) @ [1, 1 << 24] + (np.nan_to_num(a[:, 2]) * 50).round().astype(np.int64) * (1 << 50), return_index=True); a, at = a[u], at[u]
            for I, J in S:
                x0, z0 = X0 + I * C, Z0 + J * C; k = (a[:, 0] > x0 - MARGE) & (a[:, 0] < x0 + C + MARGE) & (a[:, 1] > z0 - MARGE) & (a[:, 1] < z0 + C + MARGE)
                if k.any(): PT[(I, J)][n].append((a[k], at[k]))
        print(f[-6:], len(vus), flush=True)
    noms = np.array(sorted(RES, key=RES.get))
    for q in S:
        o = {'reseaux': noms}
        for n, l in D[q].items(): o[n + '_c'] = np.concatenate([a for a, _ in l]); o[n + '_o'] = np.r_[0, np.cumsum([len(a) for a, _ in l])].astype(np.int32); o[n + '_a'] = np.array([t for _, t in l], np.int32)
        for n, l in PT[q].items():
            a = np.concatenate([x for x, _ in l]); at = np.concatenate([x for _, x in l]); _, u = np.unique(np.round(np.nan_to_num(a) * [20, 20, 50]).astype(np.int64), axis=0, return_index=True); o[n] = a[u]; o[n + '_a'] = at[u]
        f = f'{SRC}pcrs_{q[0]}_{q[1]}.npz'; np.savez_compressed(f + '.tmp.npz', **o); os.replace(f + '.tmp.npz', f)
    print('pcrs', len(S), 'secteurs')
COUCHES = ('arbres', 'chaussees', 'bords_chaussee', 'ilots', 'voies_ferrees', 'ponts', 'plan_eau', 'plan_eau_detail', 'chemins', 'mobilier', 'bancs', 'corbeilles', 'fontaines', 'bornes_fontaine', 'cyclable', 'couloirs_bus', 'velov', 'taxis', 'stationnement_velo', 'marches', 'silos_verre', 'toilettes', 'haltes_fluviales', 'bornes_recharge', 'parcs', 'livraisons', 'motos', 'pmr', 'trams', 'bus', 'arrets', 'entrees_metro', 'sport', 'cimetieres')
def rogne(p, k, A, s):
    """les très longues géométries (fleuves, lignes de bus) sont coupées au secteur, marge 120 m"""
    if k == 'P' or sum(len(a) for a in A) < 160: return p, k, A
    import shapely; from shapely.geometry import Polygon, LineString
    x0, z0 = X0 + s[0] * C - 120, Z0 + s[1] * C - 120; r = (x0, z0, x0 + C + 240, z0 + C + 240)
    if k == 'L':
        o = [np.asarray(g.coords) for a in A if len(a) > 1 for q in [shapely.clip_by_rect(LineString(a), *r)] for g in getattr(q, 'geoms', [q]) if g.geom_type == 'LineString' and not g.is_empty]; return p, k, o
    n = p.get('_m') or [len(A)]; o, m, i = [], [], 0
    for c in n:
        q = Polygon(A[i], A[i + 1:i + c]); i += c; q = shapely.clip_by_rect(q if q.is_valid else q.buffer(0), *r)
        for g in getattr(q, 'geoms', [q]):
            if g.geom_type == 'Polygon' and not g.is_empty: o += [np.asarray(g.exterior.coords)] + [np.asarray(t.coords) for t in g.interiors]; m.append(1 + len(g.interiors))
    return {**p, '_m': m}, k, o
def couches():
    S = secteurs(); D = collections.defaultdict(lambda: collections.defaultdict(list)); Sx = set(S)
    for c in COUCHES:
        f = OF + 'couches/' + c + '.geojson'
        if not os.path.exists(f): print('absent', c); continue
        n = 0
        for q in json.load(open(f))['features']:
            g = q['geometry']
            if not g: continue
            t, k = g['type'], g['coordinates']; k = {'Point': lambda: ('P', [[k]]), 'MultiPoint': lambda: ('P', [[a] for a in k]), 'LineString': lambda: ('L', [k]), 'MultiLineString': lambda: ('L', k), 'Polygon': lambda: ('A', k), 'MultiPolygon': lambda: ('A', [r for a in k for r in a])}[t]()
            A = [(lambda a: np.stack([a[:, 0] - OX, OY - a[:, 1]], 1))(np.asarray([p[:2] for p in r if len(p) > 1], float)) for r in k[1] if len(r)]
            if not A: continue
            p = {a: b for a, b in q['properties'].items() if b not in (None, '', False) and a not in ('gid', 'codefuv', 'last_update', 'last_update_fme')}
            if t == 'MultiPolygon': p['_m'] = [len(a) for a in g['coordinates']]
            for s in cases(boite(np.concatenate(A)), Sx):
                q2 = rogne(p, k[0], A, s)
                if q2[2]: D[s][c].append(q2); n += 1
        print(c, n, flush=True)
    for s in S: ecrit({c: l for c, l in D[s].items()}, f'{SRC}couches_{s[0]}_{s[1]}.pkl')
if __name__ == '__main__':
    os.makedirs(SRC, exist_ok=True); L = secteurs(); print(len(L), 'secteurs', L[:12])
    for a in sys.argv[1:]: {'osm': osm, 'bati': bati, 'pcrs': pcrs, 'couches': couches}[a]()
