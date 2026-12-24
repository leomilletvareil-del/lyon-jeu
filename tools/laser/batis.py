"""Immeubles des maquettes 2018 rangés par secteur -> /home/claude/raw/laser/bati/I_J.pkl : [{id, attrs, T (n,3,3) triangles de toit x, y (jeu), z, e (emprise shapely)}]
usage : batis.py [arr …]   (sans argument : les 9) ; chaque arrondissement est écrit dans bati/a<arr>.pkl puis réparti."""
import pickle, gc, time, shapely, mapbox_earcut as ec
from shapely.geometry import Polygon
from commun import *
D = LAS + 'bati/'
def triangles(s):
    """triangles d'une face (contour et trous), par projection sur son plan"""
    R = [r[:-1] if len(r) > 3 and np.allclose(r[0], r[-1]) else r for r in s['rings']]; r = R[0]
    if len(r) < 3: return []
    if len(R) == 1 and len(r) == 3: return [r]
    q = np.concatenate(R); n = np.zeros(3); a = R[0]; b = np.roll(a, -1, 0); n = np.cross(a, b).sum(0); k = [i for i in range(3) if i != int(np.argmax(np.abs(n)))]
    try: t = ec.triangulate_float64(q[:, k].copy(), np.cumsum([len(x) for x in R]).astype(np.uint32)).reshape(-1, 3)
    except Exception: return []
    return list(q[t])
def arrondissement(a):
    gc.disable(); o = pickle.load(open(RAW + f'pkl/bati_{a}.pkl', 'rb')); gc.enable(); L = []
    for ob in o:
        t = [x for s in ob['surfs'] if s['t'] == 'R' for x in triangles(s)]
        if not t: continue
        T = np.array(t, np.float32); T[:, :, 1] -= Y0; e = []
        for q in T:
            p = Polygon(q[:, [0, 2]])
            if p.area > .02: e.append(p.buffer(.02, join_style=2))
        if not e: continue
        e = shapely.union_all(e, grid_size=.01).buffer(-.02, join_style=2); L.append(dict(id=ob['attrs'].get('BUILDINGID') or ob['id'], attrs=ob['attrs'], T=T, e=e))
    return L
def lit(I, J):
    f = D + f'{I}_{J}.pkl'; return pickle.load(open(f, 'rb')) if os.path.exists(f) else []
if __name__ == '__main__':
    os.makedirs(D, exist_ok=True)
    for a in sys.argv[1:] or '123456789':
        t = time.time(); f = D + f'a{a}.pkl'
        if not os.path.exists(f): L = arrondissement(a); pickle.dump(L, open(f + '.tmp', 'wb'), 5); os.replace(f + '.tmp', f); print(a, len(L), 'immeubles', round(time.time() - t, 1), 's', flush=True)
    if all(os.path.exists(D + f'a{a}.pkl') for a in '123456789'):
        S = {}; vus = set()
        for a in '123456789':
            for b in pickle.load(open(D + f'a{a}.pkl', 'rb')):
                c = b['e'].representative_point(); k = (b['id'], round(c.x), round(c.y))
                if k not in vus: vus.add(k); S.setdefault(secteur(c.x, c.y), []).append(b)
        for (I, J), L in S.items(): pickle.dump(L, open(D + f'{I}_{J}.pkl', 'wb'), 5)
        for a in '123456789': os.remove(D + f'a{a}.pkl')
        print(len(vus), 'immeubles dans', len(S), 'secteurs')
