"""Tunnels et passages couverts : tracés d'OpenStreetMap, profil en long calculé -> public/ville/relief/tunnels.json
usage : tunnels.py    (après relief.py : les portails prennent l'altitude du relief)
Règle : dans le relief, h est le sol à ciel ouvert et p ce qui passe au-dessus (ponts) ; tout ce qui est couvert par la terre ou par une rue est ici, jamais dans h.
Le profil relie les portails comme un fil tendu sous le sol : il descend juste ce qu'il faut pour garder la hauteur libre et un mètre de couverture (9 m sous le lit des fleuves)."""
import time, shapely, osm
import numba as nb
from commun import *
from lecteur import Lecteur
ROUTE = {'motorway': 11, 'trunk': 9, 'primary': 8, 'secondary': 7.5, 'tertiary': 7, 'unclassified': 6, 'residential': 6, 'living_street': 5, 'service': 4, 'busway': 4.5}; DOUX = {'cycleway': 3.5, 'path': 4, 'footway': 3, 'pedestrian': 6, 'steps': 3}
RAIL = {'subway': 'metro', 'funicular': 'funiculaire', 'tram': 'tram', 'rail': 'train', 'light_rail': 'tram', 'narrow_gauge': 'train', 'disused': 'desaffecte', 'abandoned': 'desaffecte'}
# profondeur des rails sous la rue aux stations (estimée : lignes A, B et C en tranchée couverte, ligne D au tunnelier)
PROFONDEUR = {'A': 7.5, 'B': 8., 'C': 8., 'D': 15.}; STATION = {('D', 'Vieux Lyon'): 22, ('D', 'Bellecour'): 18, ('D', 'Gorge de Loup'): 8, ('D', 'Gare de Vaise'): 8, ('D', 'Valmy'): 17, ('B', 'Charpennes'): 14, ('C', 'Hôtel de Ville'): 14, ('C', 'Croix-Rousse'): 18, ('D', 'Grange Blanche'): 12, ('D', 'Gare de Vénissieux'): 8, ('B', 'Saxe'): 8}
PAS = 5.
def nombre(v, d=None):
    try: return float(str(v).replace(',', '.').split(';')[0].strip())
    except (ValueError, TypeError): return d
def famille(p):
    h = p.get('highway', '').replace('_link', ''); r = p.get('railway')
    if h in ROUTE: return 'route'
    if h in DOUX: return 'doux'
    if r in RAIL: return RAIL[r]
@nb.njit(cache=True)
def tend(y, fixe, plafond, A, B, D, n):
    """fil tendu : chaque point au milieu de ses voisins, sans dépasser le plafond (surrelaxation, voisins rangés par nœud)"""
    N = len(y); deb = np.zeros(N + 1, np.int64)
    for e in range(len(A)): deb[A[e] + 1] += 1; deb[B[e] + 1] += 1
    for i in range(N): deb[i + 1] += deb[i]
    q = deb[:-1].copy(); V = np.empty(2 * len(A), np.int64); W = np.empty(2 * len(A))
    for e in range(len(A)): V[q[A[e]]] = B[e]; W[q[A[e]]] = 1 / D[e]; q[A[e]] += 1; V[q[B[e]]] = A[e]; W[q[B[e]]] = 1 / D[e]; q[B[e]] += 1
    for t in range(n):
        m = 0.
        for k in range(N):
            i = k if t % 2 == 0 else N - 1 - k
            if fixe[i] or deb[i] == deb[i + 1]: continue
            s = 0.; w = 0.
            for j in range(deb[i], deb[i + 1]): s += W[j] * y[V[j]]; w += W[j]
            v = min(y[i] + 1.9 * (s / w - y[i]), plafond[i]); m = max(m, abs(v - y[i])); y[i] = v
        if m < 1e-4: break
    return y
def garde_centre(O, PO):
    """au centre, le sol est déjà bâti sur les altitudes publiées : elles ne bougent pas ; au-dehors, l'écart s'installe sur 80 m"""
    f = RAC + '/public/ville/relief/tunnels.json'
    if not os.path.exists(f): return
    v = json.load(open(f)); T = {o['cle']: o for o in v['tunnels']}; hors = lambda x, z: math.hypot(max(CENTRE[0] - x, 0, x - CENTRE[2]), max(CENTRE[1] - z, 0, z - CENTRE[3])); n = 0
    for o in O:
        a = T.get(o['cle'])
        if not a: continue
        c = np.array(a['axe'])
        for q in o['axe']:
            d = np.hypot(c[:, 0] - q[0], c[:, 1] - q[1]); i = int(d.argmin())
            if len(c) > 1: j = min(max(i, 0), len(c) - 1); k = min((k for k in (j - 1, j + 1) if 0 <= k < len(c)), key=lambda k: d[k]); w = d[k] / max(d[k] + d[j], 1e-6); y = c[j, 2] * w + c[k, 2] * (1 - w)
            else: y = c[0, 2]
            w = min(1., hors(q[0], q[1]) / 80); w = w * w * (3 - 2 * w); n += w < 1; q[2] = round(float(y + (q[2] - y) * w), 2)
    P = {(p['x'], p['z']): p['y'] for p in v['portails']}
    for p in PO:
        w = min(1., hors(p['x'], p['z']) / 80); w = w * w * (3 - 2 * w); y = P.get((p['x'], p['z']), p['y']); p['y'] = round(y + (p['y'] - y) * w, 2)
    print('altitudes gardées au centre :', n, 'points')
def principal():
    t0 = time.time(); L = Lecteur(); Z = arrondissements().buffer(900); V = []; vus = set()
    for p, g in osm.lit('voies'):
        if g.geom_type != 'LineString' or not Z.intersects(g): continue
        f = famille(p); 
        if f is None or p.get('area') == 'yes': continue
        V.append((p, np.asarray(g.coords)[:, :2], f, (p.get('tunnel') in ('yes', 'covered', 'avalanche_protector') or p.get('covered') == 'yes' and f == 'route' and p['highway'] != 'service' and g.length > 25) and (g.length > 9 or f not in ('doux',))))
    cle = lambda q: (round(float(q[0]), 1), round(float(q[1]), 1)); libre = {}
    groupe = lambda f: 'rue' if f in ('route', 'doux') else 'metro' if f == 'metro' else 'rail'
    for p, q, f, t in V:
        if not t: libre.setdefault((groupe(f), cle(q[0])), []).append((q, p)); libre.setdefault((groupe(f), cle(q[-1])), []).append((q[::-1], p))
    N, id_, E, T = [], {}, [], []                                          # noeuds du calcul, arêtes, tunnels
    def noeud(k, x, z):
        if k not in id_: id_[k] = len(N); N.append((x, z))
        return id_[k]
    for p, q, f, t in V:
        if not (t or f == 'metro'): continue
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; n = max(1, int(math.ceil(d[-1] / PAS))); s = np.linspace(0, d[-1], n + 1); X, Y = np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1]); g = groupe(f)
        I = [noeud((g, cle(q[0])), *q[0])] + [noeud((p['_id'], i), X[i], Y[i]) for i in range(1, n)] + [noeud((g, cle(q[-1])), *q[-1])]
        for a, b in zip(I[:-1], I[1:]): E.append((a, b, max(d[-1] / n, .1), {'route': .09, 'doux': .12, 'metro': .2 if p.get('name') == 'Ligne C' else .07, 'funiculaire': .4, 'desaffecte': .4, 'tram': .08}.get(f, .035)))
        T.append((p, f, t, I, d[-1]))
    P = np.array(N); sol = L.sol(P[:, 0], P[:, 1]); eau = L.eau(P[:, 0], P[:, 1]); pont = L.pont(P[:, 0], P[:, 1]); y = np.full(len(P), np.nan); fixe = np.zeros(len(P), bool); plafond = np.full(len(P), 1e3); portails = []
    for p, f, t, I, lg in T:
        h = nombre(p.get('maxheight')) or {'route': 4.3, 'doux': 2.8, 'metro': 4.5, 'tram': 5, 'train': 6, 'funiculaire': 4}.get(f, 4); m = np.array(I); c = np.where(np.isfinite(eau[m]), eau[m] - 9 - h, sol[m] - h - 1)
        if t and p.get('tunnel') in (None, 'no'): pass                       # quai couvert : tout droit d'une sortie à l'autre, ce qui le couvre est assez haut
        elif t: plafond[m] = np.fmin(plafond[m], c)
        elif f == 'metro': y[m] = np.where(np.isfinite(pont[m]), pont[m], sol[m]); fixe[m] = np.isfinite(y[m])
    for (g, k), i in id_.items():                                          # portails : là où le tunnel rencontre une voie à l'air libre
        if not isinstance(k, tuple) or (g, k) not in libre: continue
        v = []
        for q, p in libre[g, k]:
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; s = np.array([2, 4, 6, 8, 10]); s = s[s <= d[-1]] if d[-1] > 1.5 else np.array([d[-1]]); x_, z_ = np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1]); a = L.sol(x_, z_); b = L.pont(x_, z_); v.append(np.nanpercentile(np.where(np.isfinite(b) & (p.get('bridge') not in (None, 'no')), b, a), 30))
            c = math.atan2(q[0][0] - q[min(1, len(q) - 1)][0], q[0][1] - q[min(1, len(q) - 1)][1])
        v = [w for w in v if np.isfinite(w)]
        if v: y[i] = min(v); fixe[i] = True; plafond[i] = 1e3; portails.append((i, g, c))
    for i, _, _ in portails:                                                # tubes jumeaux : même bouche, même altitude (le relief voit parfois le talus au-dessus)
        v = [y[j] for j, _, _ in portails if math.hypot(P[i, 0] - P[j, 0], P[i, 1] - P[j, 1]) < 16]
        if y[i] - min(v) > 2.5: y[i] = min(v)
    A = np.array([e[0] for e in E]); B = np.array([e[1] for e in E]); D = np.array([e[2] for e in E], float); dist = np.where(fixe, 0., 1e9)
    for _ in range(12):
        np.minimum.at(dist, A, dist[B] + D); np.minimum.at(dist, B, dist[A] + D)
    plafond = np.where(dist < 14, 1e3, plafond)                             # la couverture ne compte pas dans les premiers mètres
    for p, g in osm.lit('voies'):                                           # stations de métro
        if g.geom_type != 'Point' or p.get('subway') != 'yes' or p.get('railway') not in ('stop', 'station') or not p.get('name'): continue
        q = np.array(g.coords[0]); m = [i for a in T if a[1] == 'metro' for i in a[3]]
        if not m: break
        m = np.array(m); d = np.hypot(P[m, 0] - q[0], P[m, 1] - q[1]); i = m[np.argmin(d)]
        if d.min() > 12 or fixe[i]: continue
        for a in T:
            if a[1] == 'metro' and i in a[3]:
                l = (a[0].get('name') or '').replace('Ligne ', '')[:1]; pr = next((v for (c, n), v in STATION.items() if c == l and p['name'].startswith(n)), PROFONDEUR.get(l, 9)); y[i] = sol[i] - pr; fixe[i] = np.isfinite(y[i]); break
    fixe &= np.isfinite(y); y0 = np.nanmean(y[fixe]); from_ = np.where(np.isfinite(y), y, y0)
    # départ : valeur du point fixe le plus proche, de proche en proche
    dd = np.where(fixe, 0., 1e9); v = from_.copy()
    for _ in range(4000):
        a = dd[A] + D < dd[B] - 1e-6; b = dd[B] + D < dd[A] - 1e-6
        if not a.any() and not b.any(): break
        dd[B[a]] = dd[A[a]] + D[a]; v[B[a]] = v[A[a]]; dd[A[b]] = dd[B[b]] + D[b]; v[A[b]] = v[B[b]]
    v = tend(v.astype(float), fixe, np.where(np.isfinite(plafond), plafond, 1e3), A, B, D, 20000); PE = np.array([e[3] for e in E]); bas = np.where(fixe, v, -1e3)
    for _ in range(3000):                                                   # pente limitée : près d'un portail, la pente passe avant la couverture
        o = bas.copy(); np.maximum.at(bas, B, bas[A] - PE * D); np.maximum.at(bas, A, bas[B] - PE * D)
        if np.abs(bas - o).max() < 1e-6: break
    v = np.maximum(v, bas); O = []; tun = {i: k for k, a in enumerate(T) for i in (a[3][0], a[3][-1])}
    for p, f, t, I, lg in T:
        if not t: continue
        i = np.array(I); s = sol[i]; h = nombre(p.get('maxheight')) or {'route': 4.3, 'doux': 2.8, 'metro': 4.5, 'tram': 5, 'train': 6, 'funiculaire': 4}.get(f, 4)
        if len(i) > 2 and np.nanmax(np.abs(s[1:-1] - v[i][1:-1])) < .8: continue                          # la rue est à l'air libre sous un simple pont : le relief suffit
        l = nombre(p.get('width')) or (nombre(p.get('lanes'), 0) * 3.2 + 1 if nombre(p.get('lanes')) else {**ROUTE, **DOUX}.get(p.get('highway', '').replace('_link', ''), {'metro': 4, 'funiculaire': 3.4, 'tram': 3.6, 'train': 5}.get(f, 4)))
        x = P[i]; k = [0] + [j for j in range(1, len(i) - 1) if j % 2 == 0 or abs(v[i[j - 1]] - 2 * v[i[j]] + v[i[j + 1]]) > .05] + [len(i) - 1]; k = sorted(set(k))
        o = dict(cle=p['_id'], nom=p.get('name') or '', genre=f, voie=p.get('highway') or p.get('railway'), largeur=round(l, 1), hauteur=round(h, 1), sens={'yes': 1, '-1': -1}.get(p.get('oneway'), 0), couche=int(nombre(p.get('layer'), -1)), axe=[[round(float(x[j, 0]), 2), round(float(x[j, 1]), 2), round(float(v[i[j]]), 2)] for j in k], bouts=['portail' if fixe[q] and f != 'metro' else 'suite' if sum(q in (a[3][0], a[3][-1]) for a in T if a[2]) > 1 else 'fond' for q in (I[0], I[-1])])
        for c, q in (('vitesse', 'maxspeed'), ('voies', 'lanes'), ('pietons', 'foot'), ('velos', 'bicycle')):
            if p.get(q): o[c] = p[q]
        pente = np.abs(np.diff(v[i])) / np.maximum(np.hypot(*np.diff(x, axis=0).T), .1); o['pente'] = round(float(pente.max()) * 100, 1); O.append(o)
    utiles = {tuple(q[:2]) for o in O for q in (o['axe'][0], o['axe'][-1])}; PO = [dict(x=round(float(P[i, 0]), 2), z=round(float(P[i, 1]), 2), y=round(float(v[i]), 2), cap=round(c, 3), famille=g) for i, g, c in portails if (round(float(P[i, 0]), 2), round(float(P[i, 1]), 2)) in utiles]
    garde_centre(O, PO); assert np.isfinite([q for o in O for a in o['axe'] for q in a]).all(); ecrit_json(RAC + '/public/ville/relief/tunnels.json', dict(version=1, tunnels=O, portails=PO)); print(len(O), 'tunnels,', len(PO), 'portails,', os.path.getsize(RAC + '/public/ville/relief/tunnels.json') // 1024, 'Ko', round(time.time() - t0, 1), 's')
    for o in sorted(O, key=lambda o: -math.hypot(o['axe'][0][0] - o['axe'][-1][0], o['axe'][0][1] - o['axe'][-1][1]))[:40]: print(f"{o['genre']:12s}{o['nom'][:44]:46s}{o['axe'][0]} -> {o['axe'][-1]} bas {min(q[2] for q in o['axe'])} pente {o['pente']} % {o['bouts']}")
if __name__ == '__main__': principal()
