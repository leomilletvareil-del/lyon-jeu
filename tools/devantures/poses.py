"""Quels panoramas servent à quelles façades, et leur vraie pose.
  choix(I, J, rue) -> façades à commerces et panoramas utiles ; poses(I, J, rue) -> /home/claude/raw/eq_devantures/poses/s_I_J.pkl { id: { pose, note, err (m, médiane), n (blocs), t, dens, seq } }"""
import collections, time
from recale import *
import shapely
from panoramax import PA
DEPUIS = 1665500000                                               # 11 octobre 2022 : le relevé Immergis de la Métropole et tout ce qui suit
@functools.lru_cache(maxsize=1)
def index():
    """panoramas depuis octobre 2022, séquences sous etalab-2.0 seulement"""
    d = np.load(PA + 'index.npz'); S = json.load(open(PA + 'sequences.json'))['liste']; L = json.load(open(PA + 'licences.json')); bon = np.array([(L.get(s) or {}).get('lic') == 'etalab-2.0' for s in S]); m = (d['t'] > DEPUIS) & bon[d['seq']]; o = {k: d[k][m] for k in ('id', 'x', 'z', 't', 'cap', 'dens', 'seq')}; o['cap'] = lisse(o); o['arbre'] = cKDTree(np.c_[o['x'], o['z']]); return o
def lisse(o):
    """le cap annoncé des GoPro saute de 20° d'une image à l'autre : on prend, sur les 9 images voisines de la séquence, la médiane des caps annoncés et de la direction parcourue"""
    n = len(o['x']); r = np.lexsort((o['t'], o['seq'])); cap = np.radians(o['cap'][r].astype(np.float64)); x, z, s, t = o['x'][r].astype(np.float64), o['z'][r].astype(np.float64), o['seq'][r], o['t'][r]; C = []; W = []
    for k in range(-4, 5):
        j = np.clip(np.arange(n) + k, 0, n - 1); ok = (s[j] == s) & (np.abs(t[j] - t) < 20) & (np.hypot(x[j] - x, z[j] - z) < 45); C.append(np.exp(1j * cap[j])); W.append(ok * (1.2 - .1 * abs(k)))
        if 1 < abs(k): dx, dz = (x[j] - x) * np.sign(k), (z[j] - z) * np.sign(k); q = np.hypot(dx, dz); C.append((dx * 1j - dz) / np.maximum(q, 1e-6)); W.append(ok * (q > 4) * .8)
    C, W = np.array(C), np.array(W); m = (C * W).sum(0); m /= np.maximum(np.abs(m), 1e-9)
    for _ in range(8): e = np.abs(np.angle(C / m)); w = W / np.maximum(e, .03); m = (C * w).sum(0); m /= np.maximum(np.abs(m), 1e-9)      # médiane circulaire (moindres écarts)
    e = np.degrees(np.angle(np.exp(1j * cap) / m)); droit = np.where((o['dens'][r] < 20) | (np.abs(e) > 25), np.degrees(np.angle(m)), np.degrees(cap)); out = np.empty(n, np.float32); out[r] = droit % 360; return out
def monde(I, J, marge=60):
    """façades sur rue du secteur et de ses bords, arbre des milieux, emprises, murs de référence"""
    Z = zone(I, J, marge); F = []
    for b, ici in Z:
        for f in b['fa']: F.append(dict(f, b=b['id'], bat=b, ici=ici, cle=f"{b['id']}/{f['k']}"))
    REFS = {}
    for i in (I - 1, I, I + 1):
        for j in (J - 1, J, J + 1):
            if (i, j) == (I, J) or os.path.exists(f'{REF}s_{i}_{j}.pkl') and any(f['cle'] for f in F): REFS.update(reference(i, j))
    A = cKDTree(np.array([[f['o'][0] + f['d'][0] * f['L'] / 2, f['o'][1] + f['d'][1] * f['L'] / 2] for f in F])); E = [b['emp'].buffer(-.4) for b, _ in Z]; return F, REFS, A, (shapely.STRtree(E), E)
def commerces_de_facade(I, J):
    A = json.load(open(f'{EQ}aff/s_{I}_{J}.json'))['facades']; return {k: [o for o in v if o['rang'] < 3 and not o.get('flou')] for k, v in A.items() if any(o['rang'] < 3 and not o.get('flou') for o in v)}
def note_vue(P, f, u):
    """qualité d'une vue pour le morceau de façade autour de u : px par mètre, de face, récente"""
    dx, dz = P['x'] - (f['o'][0] + f['d'][0] * u), P['z'] - (f['o'][1] + f['d'][1] * u); w = dx * f['n'][0] + dz * f['n'][1]; q = np.hypot(dx, dz); cs = w / np.maximum(q, .1); res = np.where(P['dens'] < 20, 16, 22.75) * 57.3 / np.maximum(q, 2.5) * np.maximum(cs, 0); return np.where((w > 2.2) & (w < 26) & (cs > .62), res, 0), w, cs
def choisit(I, J, rue=None, par=5):
    """-> (façades visées {cle: [u visés]}, panoramas {rang: {cles}}) : assez de vues par morceau de 6 m, le moins possible d'images en tout"""
    F, REFS, A, emps = monde(I, J); P = index(); C = commerces_de_facade(I, J); vises, servis = {}, collections.defaultdict(set); besoins = []
    for f in F:
        if not f['ici'] or f['cle'] not in C or f['L'] < 1.8 or f['bat']['mo'] or rue and f['rue'] not in rue: continue
        n = max(1, round(f['L'] / 6)); vises[f['cle']] = f
        for k in range(n):
            u = (k + .5) * f['L'] / n; x, z = f['o'][0] + f['d'][0] * u, f['o'][1] + f['d'][1] * u; i = np.array(P['arbre'].query_ball_point([x, z], 27), int)
            if not len(i): continue
            q = {c: P[c][i] for c in ('x', 'z', 't', 'dens', 'seq')}; r, w, cs = note_vue(q, f, u); ok = r > 26
            if not ok.any(): continue
            i, r, t, sq = i[ok], r[ok], q['t'][ok], q['seq'][ok]; an = (t.max() - t) / 31556952; val = np.minimum(r, 110) / 110 + 1.1 * np.exp(-an / 1.2); besoins.append((f['cle'], u, x, z, i, val, sq))
    besoins.sort(key=lambda b: len(b[4]))                          # les morceaux les moins bien vus choisissent d'abord
    pris = {}
    for cle, u, x, z, i, val, sq in besoins:
        v = val + np.array([.55 * (j in pris) for j in i]); mis = []; o = np.argsort(-v); vus = collections.Counter()
        for k in o:
            j = int(i[k])
            if any(math.hypot(P['x'][j] - P['x'][m], P['z'][j] - P['z'][m]) < 1.3 for m in mis) or vus[sq[k]] >= 3: continue
            if any(emps[1][e].intersection(shapely.LineString([(P['x'][j], P['z'][j]), (x, z)])).length > 1.2 for e in emps[0].query(shapely.LineString([(P['x'][j], P['z'][j]), (x, z)]))): continue
            mis.append(j); vus[sq[k]] += 1; pris[j] = 1; servis[j].add(cle)
            if len(mis) >= par: break
    return vises, servis, (F, REFS, A, emps)
def poses(I, J, rue=None, duree=1e9, par=5):
    t0 = time.time(); os.makedirs(EQ + 'poses', exist_ok=True); p = f'{EQ}poses/s_{I}_{J}.pkl'; D = pickle.load(open(p, 'rb')) if os.path.exists(p) else {}; vises, servis, M = choisit(I, J, rue, par); F, REFS, A, emps = M; P = index(); L = [i for i in servis if P['id'][i].decode() not in D]
    print(len(vises), 'façades à commerces,', len(servis), 'panoramas utiles,', len(L), 'à recaler', flush=True); L.sort(key=lambda i: (P['seq'][i], P['t'][i])); from rattache import nu; sys.path.insert(0, R + '/tools/ville'); from relief import Sol; sol = Sol(); G = collections.defaultdict(list)
    for i in L: G[P['seq'][i]].append(i)
    n = 0
    for sq, K in sorted(G.items(), key=lambda t: -len(t[1])):
        E = []                                                     # meilleures poses de chaque image de la séquence
        for i in K:
            x, z, cap = float(P['x'][i]), float(P['z'][i]), math.radians(float(P['cap'][i])); im = pano.image_sd(P['id'][i])
            if im is None: D[P['id'][i].decode()] = dict(mort=1); continue
            vis = visibles(x, z, F, A, emps); pts = points(x, z, vis, F, REFS)
            if pts is None or len(pts[0]) < 60: D[P['id'][i].decode()] = dict(raison='pas assez de murs connus autour'); continue
            f = min((F[k] for k in vis), key=lambda f: abs((x - f['o'][0]) * f['n'][0] + (z - f['o'][1]) * f['n'][1])); s = float(sol.h(np.array([x]), np.array([z]))[0]); s = s if s == s else REFS[f['cle']]['sol'] if f['cle'] in REFS else 0.; c, Es = candidats(im, x, z, cap, s, pts, f['d'], 2.5 if P['dens'][i] < 20 else 2.7); E.append((i, x, z, cap, s, vis, c, im)); n += 1
            if len(E) >= 24: suite(E, D, P, F, REFS); E = []; pickle.dump(D, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p)
            if time.time() - t0 > duree: break
        if E: suite(E, D, P, F, REFS)
        pickle.dump(D, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p); print(sq, len(K), 'images', round(time.time() - t0), 's', flush=True)
        if time.time() - t0 > duree: print('pause', flush=True); return 3
    bons = [d for d in D.values() if d.get('err') is not None]; print(len(D), 'panoramas,', len(bons), 'recalés, erreur médiane', round(float(np.median([d['err'] for d in bons])), 3) if bons else '-', 'm ;', sum(d['err'] < .06 for d in bons), 'sous 6 cm'); return 0
def suite(E, D, P, F, REFS):
    """enchaînement le plus régulier des corrections le long de la séquence (Viterbi), puis serrage bloc par bloc"""
    V, B = [], []
    for k, (i, x, z, cap, s, vis, c, im) in enumerate(E):
        co = [(p[0] - x, p[2] - z, p[3] - cap) for _, p in c]; no = np.array([v for v, _ in c]); no = (no.max() - no) * 14
        if k == 0: V.append(no); B.append(None); continue
        i0, x0, z0, cap0, *_ = E[k - 1]; c0 = [(p[0] - x0, p[2] - z0, p[3] - cap0) for _, p in E[k - 1][6]]; ec = math.hypot(x - x0, z - z0); sg = .35 + .05 * min(ec, 60); T = np.array([[min(6, (math.hypot(a[0] - b[0], a[1] - b[1]) / sg) ** 2 * .5 + (abs(a[2] - b[2]) / .06) ** 2 * .3) for b in c0] for a in co]); q = T + V[-1][None]; B.append(q.argmin(1)); V.append(q.min(1) + no)
    j = int(np.argmin(V[-1])); ch = [j]
    for k in range(len(E) - 1, 0, -1): j = int(B[k][j]); ch.append(j)
    for (i, x, z, cap, s, vis, c, im), j in zip(E, ch[::-1]):
        no, p = c[j]; e = None
        for t in range(3):
            q = erreur(im, p, vis, F, REFS, cher=(.7, .45, .3)[t])
            if len(q) < 8: break
            p2, _ = resserre(p, q, F)
            if np.abs(p2 - p)[[0, 1, 2]].max() > 1.2 or abs(p2[3] - p[3]) > .1: break
            p = p2
        q = erreur(im, p, vis, F, REFS, cher=.3); e = np.array([math.hypot(a[3], a[4]) for a in q]); D[P['id'][i].decode()] = dict(pose=p, note=no, second=c[1][0] if len(c) > 1 else 0, err=float(np.median(e)) if len(e) >= 6 else None, n=len(e), t=int(P['t'][i]), dens=int(P['dens'][i]), seq=int(P['seq'][i]), dx=p[0] - x, dz=p[2] - z, dcap=math.degrees(p[3] - cap), h=p[1] - s)
