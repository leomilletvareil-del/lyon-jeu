"""Ponts et passerelles que le laser n'a pas classés : tablier refait le long de la voie d'OpenStreetMap, puis contrôle des rues (trous, marches).
usage : ouvrages.py [--controle]     agit sur raw/laser/relief/r_I_J.npz (hors centre), avant couture.py ; --controle : ne change rien
Sortie : /home/claude/raw/laser/controle_rues.json [{x, z, saut, nom, genre}] et un résumé."""
import shapely, osm, time
from shapely.ops import linemerge
from scipy.spatial import cKDTree
from commun import *
from lecteur import Lecteur
LARG = {'motorway': 12, 'trunk': 11, 'primary': 11, 'secondary': 10, 'tertiary': 9, 'unclassified': 7, 'residential': 7.5, 'living_street': 6, 'service': 4.5, 'pedestrian': 5, 'cycleway': 3.5, 'busway': 7, 'footway': 2.6, 'path': 2.6, 'steps': 2.4, 'track': 3}
def nombre(v):
    try: return float(str(v).replace(',', '.').split(';')[0])
    except ValueError: return None
def centre(x, z): return (x >= CENTRE[0]) & (x <= CENTRE[2]) & (z >= CENTRE[1]) & (z <= CENTRE[3])
def principal(agit):
    t0 = time.time(); L = Lecteur(); F = set(fins()); A = arrondissements().buffer(150); V = [(p, g) for p, g in osm.lit('voies') if g.geom_type == 'LineString' and ('highway' in p or 'railway' in p) and A.intersects(g)]; G = {}
    for p, g in V:
        if p.get('bridge') in (None, 'no') or p.get('railway') in ('abandoned', 'razed', 'disused', 'proposed', 'construction', 'platform') or p.get('highway') in ('proposed', 'construction', 'platform', 'corridor', 'elevator') or p.get('indoor') == 'yes': continue
        h = p.get('highway', '').replace('_link', ''); l = nombre(p.get('width')) or (nombre(p.get('lanes')) * 3.2 + 2.5 if nombre(p.get('lanes')) else LARG.get(h, 5 if 'railway' in p else 3)); G.setdefault((h or p.get('railway'), p.get('name') or '', p.get('layer') or '1', round(l, 1)), []).append(g)
    P = []; manque = 0; liste = []
    for (h, nom, c, l), gs in G.items():
        m = linemerge(gs) if len(gs) > 1 else gs[0]
        for g in lignes(m):
            if g.length < 3: continue
            s = np.arange(0, g.length + .5, 1.); q = np.array([g.interpolate(a).coords[0][:2] for a in s]); t = q[1] - q[0]; t2 = q[-1] - q[-2]; b0 = q[0] - t / max(np.hypot(*t), 1e-6) * np.array([[1.5], [3], [4.5]]); b1 = q[-1] + t2 / max(np.hypot(*t2), 1e-6) * np.array([[1.5], [3], [4.5]])
            y = L.pont(q[:, 0], q[:, 1]); sol = L.sol(q[:, 0], q[:, 1]); bout = lambda b: float(np.nanmedian([a if np.isfinite(a) else e for a, e in zip(L.pont(b[:, 0], b[:, 1]), L.sol(b[:, 0], b[:, 1]))])); ok = np.isfinite(y); S = np.r_[-1.5, s[ok], g.length + 1.5]; Y = np.r_[bout(b0), y[ok], bout(b1)]; v = np.interp(s, S, Y); trou = ~ok & (v - sol > .5) & ~centre(q[:, 0], q[:, 1])
            if trou.sum() < 3: continue
            if ok.sum() < 3 and (np.abs(np.diff(Y)) > .16 * g.length + 1).any(): continue                                   # bouts incohérents : on ne devine pas
            manque += int(trou.sum()); liste.append((round(float(trou.sum())), nom or h, h, round(float(q[trou][0, 0])), round(float(q[trou][0, 1])))); P += [(a, b, w, l / 2 + .4) for (a, b), w in zip(q[trou], v[trou])]
    print(len(G), 'groupes de voies sur ponts,', len(liste), 'à compléter,', manque, 'm ;', sorted(liste, reverse=True)[:14])
    if agit and P:
        P = np.array(P); T = cKDTree(P[:, :2]); R = P[:, 3].max(); n = 0
        for I, J in {secteur(a + dx, b + dz) for a, b in P[:, :2] for dx in (-R, 0, R) for dz in (-R, 0, R)} & F:
            if 0 <= I <= 3 and 0 <= J <= 5: continue
            f = LAS + f'relief/r_{I}_{J}.npz'; d = dict(np.load(f)); ox, oz = origine(I, J); k = [i for i in T.query_ball_point((ox + 256, oz + 256), 256 * 1.42 + R)]
            if not k: continue
            q = P[k]; X, Z = np.meshgrid(np.arange(513) + ox, np.arange(513) + oz); m = np.zeros((513, 513), bool)
            for a, b, w, r in q: i0, i1, j0, j1 = max(int(a - ox - r), 0), min(int(a - ox + r) + 2, 513), max(int(b - oz - r), 0), min(int(b - oz + r) + 2, 513); m[j0:j1, i0:i1] = True
            j, i = np.nonzero(m & ~np.isfinite(d['p']) & ~centre(X, Z)); e, a = cKDTree(q[:, :2]).query(np.c_[X[j, i], Z[j, i]]); ok = (e <= q[a, 3]) & (q[a, 2] - d['h'][j, i] > .15); p = d['p'].copy(); p[j[ok], i[ok]] = q[a[ok], 2]; d['p'] = np.round(p, 3).astype(np.float32); sauve(f, **d); n += int(ok.sum())
        print('tabliers ajoutés :', n, 'm2'); L = Lecteur()
    # contrôle : on suit chaque rue carrossable à l'air libre comme le fait le jeu
    E = []; km = 0
    for p, g in V:
        h = p.get('highway', '').replace('_link', '')
        if h not in LARG or h in ('footway', 'path', 'steps', 'service', 'track', 'cycleway') or p.get('tunnel') not in (None, 'no') or p.get('covered') == 'yes' or g.length < 4: continue
        s = np.arange(0, g.length, 1.); q = shapely.get_coordinates(shapely.line_interpolate_point(g, s)); a = L.sol(q[:, 0], q[:, 1]); b = L.pont(q[:, 0], q[:, 1]); km += g.length / 1000; y = b[0] if np.isfinite(b[0]) and p.get('bridge') not in (None, 'no') else a[0]
        for i in range(1, len(s)):
            w = b[i] if np.isfinite(b[i]) and y > b[i] - 2 else a[i]
            if abs(w - y) > .45 and secteur(*q[i]) in F: E.append(dict(x=round(float(q[i, 0]), 1), z=round(float(q[i, 1]), 1), saut=round(float(w - y), 2), nom=p.get('name') or '', genre=h, pont=p.get('bridge') not in (None, 'no')))
            y = w
    C = [e for e in E if centre(e['x'], e['z'])]; H = [e for e in E if not centre(e['x'], e['z'])]; ecrit_json(LAS + 'controle_rues.json', H); print(round(km), 'km de rues suivies : ressauts de plus de 45 cm par mètre : centre', len(C), ', ailleurs', len(H), '; les pires :', [(e['saut'], e['nom'], round(e['x']), round(e['z'])) for e in sorted(H, key=lambda e: -abs(e['saut']))[:14]], round(time.time() - t0), 's')
if __name__ == '__main__': principal('--controle' not in sys.argv)
