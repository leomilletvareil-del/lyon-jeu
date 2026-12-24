"""Lignes de tram, métro et funiculaire, et arrêts de bus : tracés OpenStreetMap (voies orientées) + arrêts officiels de la Métropole (dessertes par ligne et par sens). -> public/assets/vehicules/rails.json
    curl … /ws/rdata/tcl_sytral.tclarret/all.json -> raw/eq_vehicules/tcl/tclarret-rd.json (licence ouverte) ; python3 -I n'est pas possible ici (modules numpy, pyproj)."""
import json, re, heapq, collections, os, math, sys
import numpy as np
from pyproj import Transformer
OSM = '/home/claude/raw/osm/lyon_entier.geojsonseq'; ARR = '/home/claude/raw/eq_vehicules/tcl/tclarret-rd.json'; SOR = '/home/claude/lyon-jeu/public/assets/vehicules/rails.json'
EXTRAIT = '/home/claude/raw/eq_vehicules/tcl/rails.geojsonseq'  # les seules voies ferrées urbaines : grep -aE '"railway": ?"(tram|subway|funicular)"' sur l'extrait complet
if os.path.exists(EXTRAIT): OSM = EXTRAIT
T = Transformer.from_crs(4326, 3946, always_xy=True)
def jeu(lon, lat): X, Y = T.transform(np.asarray(lon, float), np.asarray(lat, float)); return np.stack([X-1842511.1137, -(Y-5174721.0176)], -1)
VOIES = []
with open(OSM, 'rb') as f:
    for l in f:
        q = l.replace(b'": "', b'":"')
        if not any(b'"railway":"'+k+b'"' in q for k in (b'tram', b'subway', b'funicular')): continue
        d = json.loads(l.strip(b'\x1e \n')); p = d['properties']; g = d['geometry']
        if g['type'] == 'LineString': VOIES.append((p, jeu(*np.array(g['coordinates'])[:, :2].T)))
print(len(VOIES), 'voies')
AR = json.load(open(ARR))['values']; STOPS = collections.defaultdict(list); BUS = {}
for a in AR:
    xz = jeu(float(a['lon']), float(a['lat'])); L = [q.split(':') for q in (a['desserte'] or '').split(',') if ':' in q]
    for q in L: STOPS[(q[0].strip(), q[1].strip())].append((a['nom'], xz))
    bus = sorted({q[0].strip() for q in L if not re.fullmatch(r'T\d+|[ABCD]|F\d|RX', q[0].strip())})
    if bus and -2600 < xz[0] < 6200 and -5200 < xz[1] < 6200: k = (round(xz[0]), round(xz[1])); BUS[k] = (a['nom'], xz, bus)
def graphe(genre, garde, poids=lambda p: 1.0):
    N, P, E = {}, [], collections.defaultdict(list)
    def nd(q):
        k = (round(q[0]*4), round(q[1]*4))
        if k not in N: N[k] = len(P); P.append(q)
        return N[k]
    for p, g in VOIES:
        if p['railway'] != genre or not garde(p): continue
        w = poids(p); I = [nd(q) for q in g]
        for a, b in zip(I, I[1:]):
            d = float(np.hypot(*(P[a]-P[b]))); o = {'yes': 1, '-1': -1}.get(p.get('oneway'), 0)  # à contre-voie (coût x 5) seulement pour franchir un trou des données
            E[a].append((b, d*w*(5 if o < 0 else 1))); E[b].append((a, d*w*(5 if o > 0 else 1)))
    return np.array(P), E
def chemin(P, E, a, B):
    D = {a: 0.0}; V = {}; H = [(0.0, a)]; F = set()
    while H:
        d, u = heapq.heappop(H)
        if u in F: continue
        F.add(u)
        if u in B: o = [u]; [o.append(V[o[-1]]) for _ in iter(lambda: o[-1] in V, False)]; return d, o[::-1]
        for v, w in E[u]:
            if d+w < D.get(v, 1e18): D[v] = d+w; V[v] = u; heapq.heappush(H, (d+w, v))
    return None
def long_(q): return np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
def lisse(q, pas=4.0):
    s = long_(q); n = max(2, int(s[-1]/pas)+1); t = np.linspace(0, s[-1], n); r = np.stack([np.interp(t, s, q[:, k]) for k in (0, 1)], 1)
    for _ in range(3): r[1:-1] = (r[:-2]+2*r[1:-1]+r[2:])/4
    return r
def simplifie(q, e=.06):
    g = np.zeros(len(q), bool); g[[0, -1]] = True; S = [(0, len(q)-1)]
    while S:
        a, b = S.pop()
        if b-a < 2: continue
        d = q[b]-q[a]; l = math.hypot(*d) or 1e-9; v = np.abs((q[a+1:b, 0]-q[a, 0])*d[1]-(q[a+1:b, 1]-q[a, 1])*d[0])/l; i = int(v.argmax())
        if v[i] > e: g[a+1+i] = True; S += [(a, a+1+i), (a+1+i, b)]
    return q[g]
def pose(q, xz): s = long_(q); a, b = q[:-1], q[1:]; e = b-a; t = np.clip(((xz-a)*e).sum(1)/np.maximum((e*e).sum(1), 1e-9), 0, 1); d = np.hypot(*(a+e*t[:, None]-xz).T); i = int(d.argmin()); return float(d[i]), float(s[i]+t[i]*(s[i+1]-s[i]))
def lignes(nom, genre, rayon=28, tous=False):
    """Les deux trajets orientés d'une ligne, d'un terminus à l'autre puis retour, avec leurs arrêts dans l'ordre. Ce qui sort de l'extrait de carte est coupé au dernier arrêt couvert."""
    S = {}; [S.setdefault(n, []).append(x) for q in 'AR' for n, x in STOPS[(nom, q)]]; m = re.compile(r'(?<![0-9A-Z])'+nom+r'(?![0-9])')
    P, E = graphe(genre, lambda p: tous or p.get('service') not in ('yard', 'spur'), lambda p: (1.0 if m.search((p.get('name') or '')+' '+(p.get('ref') or '')) else 1.8)*(3.0 if p.get('service') else 1.0))
    if not S or not len(P): return []
    near = lambda n, k=3: [int(i) for x in S[n] for i in np.argsort(np.hypot(*(P-x).T))[:k] if np.hypot(*(P[int(i)]-x)) < rayon]; N = [n for n in S if near(n)]
    if len(N) < 2: print(nom, 'arrêts trop loin des voies'); return []
    C = {n: np.mean(S[n], 0) for n in N}; best = None
    for a, b in sorted(((a, b) for a in N for b in N if a < b), key=lambda t: -np.hypot(*(C[t[0]]-C[t[1]])))[:14]:
        R = []
        for u, v in ((a, b), (b, a)):
            B = set(near(v, 6)); c = [r for r in (chemin(P, E, k, B) for k in near(u)) if r]
            if c: R.append(P[min(c, key=lambda r: r[0])[1]])
        if len(R) < 2: continue
        n = sum(min(pose(R[0], x)[0] for x in S[q]) < rayon for q in N); k = (n, -sum(long_(q)[-1] for q in R))
        if best is None or k > best[0]: best = (k, R)
    O = []
    for q in (best[1] if best else []):
        q = lisse(q); s0 = long_(q); A = []
        for n in N:
            d, t = min((pose(q, x) for x in S[n]), key=lambda t: t[0])
            if d < rayon: A.append((t, n))
        A.sort(); z = simplifie(q); O.append(dict(pts=[int(round(v*10)) for v in z.ravel()], arrets=[[round(pose(z, q[int(np.abs(s0-t).argmin())])[1], 1), n] for t, n in A])); print(nom, len(A), '/', len(S), 'arrêts', round(s0[-1]), 'm', len(z), 'points :', A[0][1], '->', A[-1][1])
    return O
def couvert(O, genres={'tram': 'tram', 'funi': 'funicular'}):
    """Parties en tunnel et sur pont de chaque trajet : [[début, fin], …] en mètres (attributs tunnel et bridge des voies OpenStreetMap)."""
    for g, r in genres.items():
        V = [(1 if p.get('tunnel') in ('yes', 'building_passage') else 2 if p.get('bridge') == 'yes' or p.get('covered') == 'yes' else 0, q) for p, q in VOIES if p['railway'] == r]; A = np.concatenate([q[:-1] for _, q in V]); B = np.concatenate([q[1:] for _, q in V]); K = np.concatenate([np.full(len(q)-1, k) for k, q in V])
        for n, L in O[g].items():
            for t in L:
                z = np.array(t['pts'], float).reshape(-1, 2)/10; s = long_(z); u = np.arange(0, s[-1], 2.0); q = np.stack([np.interp(u, s, z[:, k]) for k in (0, 1)], 1); e = B-A; k = np.zeros(len(u), int)
                for i, x in enumerate(q): w = np.clip(((x-A)*e).sum(1)/np.maximum((e*e).sum(1), 1e-9), 0, 1); d = np.hypot(*(A+e*w[:, None]-x).T); c = np.flatnonzero(d < d.min()+.6); k[i] = K[c].max() if (K[c] == 1).sum() == 0 else 1
                for cle, v in (('tunnels', 1), ('ponts', 2)):
                    m = np.r_[0, (k == v).astype(int), 0]; a, b = np.flatnonzero(np.diff(m) == 1), np.flatnonzero(np.diff(m) == -1); R = [[float(u[i]), float(min(s[-1], u[j-1]+2))] for i, j in zip(a, b) if j-i >= 3]; t.pop(cle, None)
                    if R: t[cle] = [[round(x, 1) for x in y] for y in R]; print(n, t['arrets'][-1][1], cle, t[cle])
GARES = {'Gare de Vaise': (4.8048, 45.7803), 'Gare de Perrache': (4.8262, 45.7488), 'Gare Jean Macé': (4.8427, 45.7447), 'Gare Part-Dieu': (4.8603, 45.7606), 'Nord': (4.8595, 45.8060), 'Sud': (4.8560, 45.7060)}
def trains(O):
    """Trains régionaux : chemins sur les voies principales, sans jamais rebrousser à un aiguillage, dans le sens préférentiel quand il est connu. grep -aE '"railway": ?"rail"' sur l'extrait complet -> train.geojsonseq"""
    N, P, E = {}, [], collections.defaultdict(list); G = {n: jeu(*c) for n, c in GARES.items()}
    def nd(q):
        k = (round(q[0]*4), round(q[1]*4))
        if k not in N: N[k] = len(P); P.append(q)
        return N[k]
    for l in open(os.path.dirname(EXTRAIT)+'/train.geojsonseq', 'rb'):
        d = json.loads(l.strip(b'\x1e \n')); p = d['properties']; g = d['geometry']
        if g['type'] != 'LineString' or p.get('service') in ('spur', 'yard') or p.get('usage') == 'industrial': continue
        w = (1 if p.get('usage') in ('main', 'branch') else 1.6)*({'crossover': 2.5, 'siding': 1.8}.get(p.get('service'), 1)); o = {'forward': 1, 'backward': -1}.get(p.get('railway:preferred_direction'), 0); I = [nd(q) for q in jeu(*np.array(g['coordinates'])[:, :2].T)]; t = 1 if p.get('tunnel') == 'yes' else 0
        VOIES.append((dict(p, railway='rail'), np.array([P[i] for i in I])))
        for a, b in zip(I, I[1:]): d_ = float(np.hypot(*(P[a]-P[b]))); E[a].append((b, d_*w*(2.2 if o < 0 else 1))); E[b].append((a, d_*w*(2.2 if o > 0 else 1)))
    Q = np.array(P); u = lambda a, b: math.atan2(*(Q[b]-Q[a]))
    def va(A, B):  # d'une gare à l'autre : état = arc orienté
        D, V, H = {}, {}, []; near = lambda x: np.flatnonzero((h := np.hypot(*(Q-x).T)) < h.min()+45).tolist(); F = set(near(B))
        for a in A if isinstance(A, list) else [(i, b) for i in near(A) for b, _ in E[i]]: D[a] = 0; heapq.heappush(H, (0, a))
        while H:
            d, (a, b) = heapq.heappop(H)
            if d > D.get((a, b), 1e18): continue
            if b in F and d > 200: o = [(a, b)]; [o.append(V[o[-1]]) for _ in iter(lambda: o[-1] in V, False)]; return o[::-1]
            k = u(a, b)
            for c, w in E[b]:
                if c == a or abs(math.atan2(math.sin(u(b, c)-k), math.cos(u(b, c)-k))) > .30: continue
                n = d+w
                if n < D.get((b, c), 1e18): D[(b, c)] = n; V[(b, c)] = (a, b); heapq.heappush(H, (n, (b, c)))
    O['train'] = {}
    for nom, L in {'R1': ['Gare de Vaise', 'Gare de Perrache', 'Gare Jean Macé', 'Gare Part-Dieu'], 'R2': ['Sud', 'Gare Part-Dieu', 'Nord']}.items():
        T_ = []
        for G_ in (L, L[::-1]):
            A = G[G_[0]]; C = []
            for x in G_[1:]:
                r = va(A, G[x])
                if not r: C = None; break
                C += r; A = [r[-1]]
            T_.append(lisse(Q[[C[0][0]]+[b for _, b in C]], 6.0) if C else None)
        for k in (0, 1):  # un sens introuvable : la voie d'à côté, 3,9 m à droite de l'autre
            if T_[k] is None and T_[1-k] is not None: a = T_[1-k]; t = np.gradient(a, axis=0); t /= np.hypot(*t.T)[:, None]; T_[k] = (a+np.stack([-t[:, 1], t[:, 0]], 1)*3.9)[::-1]
        O['train'][nom] = []
        for G_, q in zip((L, L[::-1]), T_): s0 = long_(q); z = simplifie(q, .08); A_ = [[round(pose(z, q[int(np.abs(s0-pose(q, G[n])[1]).argmin())])[1], 1), n] for n in G_ if n.startswith('Gare')]; O['train'][nom].append(dict(pts=[int(round(v*10)) for v in z.ravel()], arrets=A_)); print(nom, round(s0[-1]), 'm', len(z), 'points', A_)
    couvert(O, {'train': 'rail'})
if __name__ == '__main__' and sys.argv[1:] == ['--trains']: O = json.load(open(SOR)); trains(O); json.dump(O, open(SOR+'.neuf', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(SOR+'.neuf', SOR); print(round(os.path.getsize(SOR)/1e3), 'Ko'); sys.exit()
if __name__ == '__main__' and sys.argv[1:] == ['--tunnels']: O = json.load(open(SOR)); couvert(O); json.dump(O, open(SOR+'.neuf', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(SOR+'.neuf', SOR); sys.exit()
if __name__ == '__main__':
    O = dict(tram={}, metro={}, funi={}, bus=[])
    for n in ('T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'): O['tram'][n] = lignes(n, 'tram')
    for n in 'ABCD': O['metro'][n] = lignes(n, 'subway', 70, True)
    for n in ('F1', 'F2'): O['funi'][n] = lignes(n, 'funicular', 90, True)
    trains(O); O['bus'] = [[int(round(x[0]*10)), int(round(x[1]*10)), n, ' '.join(b[:6])] for n, x, b in BUS.values()]; couvert(O); json.dump(O, open(SOR+'.neuf', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(SOR+'.neuf', SOR); print('arrêts de bus', len(O['bus']), round(os.path.getsize(SOR)/1e3), 'Ko')
