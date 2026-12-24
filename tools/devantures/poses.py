"""Quels panoramas servent à quelles façades, et leur vraie pose.
  choix(I, J, rue) -> façades à commerces et panoramas utiles ; poses(I, J, rue) -> /home/claude/raw/eq_devantures/poses/s_I_J.pkl { id: { pose, note, err (m, médiane), n (blocs), t, dens, seq } }"""
import collections, time
from recale import *
import shapely
from panoramax import PA
CLES = set(filter(None, os.environ.get('LYON_CLES', '').split('+')))         # essai : seulement ces façades
DEPUIS = 1665500000                                               # 11 octobre 2022 : le relevé Immergis de la Métropole et tout ce qui suit
@functools.lru_cache(maxsize=1)
def index():
    """panoramas depuis octobre 2022, séquences sous etalab-2.0 seulement"""
    if FERME: o = dict(np.load(PA + 'choix.npz')); o['arbre'] = cKDTree(np.c_[o['x'], o['z']]); return o      # kit : positions déjà triées et caps déjà lissés
    d = np.load(PA + 'index.npz'); S = json.load(open(PA + 'sequences.json'))['liste']; L = json.load(open(PA + 'licences.json')); bon = np.array([(L.get(s) or {}).get('lic') == 'etalab-2.0' for s in S]); m = (d['t'] > DEPUIS) & bon[d['seq']]; o = {k: d[k][m] for k in ('id', 'x', 'z', 't', 'cap', 'dens', 'seq')}; o['cap'] = sens_de_marche(o, lisse(o)); o['arbre'] = cKDTree(np.c_[o['x'], o['z']]); return o
def sens_de_marche(o, cap):
    """l'avant d'une GoPro est le sens de la marche : quand toute une séquence annonce un quart ou un demi-tour de plus, c'est l'annonce qui est fausse (vérifié sur 9 000 images calées ; chercher la rotation dans l'image se trompe une fois sur cinq, une rue se ressemble dans les deux sens)"""
    n = len(cap); r = np.lexsort((o['t'], o['seq'])); x, z, s, t = [o[k][r].astype(np.float64) for k in ('x', 'z', 'seq', 't')]; e = np.full(n, np.nan); dx, dz = x[2:] - x[:-2], z[2:] - z[:-2]; g = np.hypot(dx, dz); ok = (s[2:] == s[:-2]) & (g > 1.5) & (g < 40) & (t[2:] - t[:-2] < 40) & (o['dens'][r][1:-1] < 20); k = np.nonzero(ok)[0] + 1; e[k] = (o['cap'][r][k] - np.degrees(np.arctan2(dx, -dz))[k - 1] + 180) % 360 - 180; out = cap.copy(); b = np.r_[0, np.nonzero(np.diff(s))[0] + 1, n]; tot = 0
    for i, j in zip(b[:-1], b[1:]):
        v = e[i:j]; v = v[np.isfinite(v)]
        if len(v) < 4: continue
        m = np.exp(1j * np.radians(v)).mean(); a = math.degrees(np.angle(m))
        if abs(m) > .6 and abs(a) > 50: out[r[i:j]] = (cap[r[i:j]] - round(a / 90) * 90) % 360; tot += j - i
    return out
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
        if not f['ici'] or f['cle'] not in C or f['L'] < 1.8 or f['bat']['mo'] or rue and f['rue'] not in rue or CLES and f['cle'] not in CLES: continue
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
    pris = np.array(sorted(servis), int); suite = pris[np.lexsort((P['t'][pris], P['seq'][pris]))] if len(pris) else pris; rang = O_T(P)
    for i, j in zip(suite[:-1], suite[1:]):                       # les prises entre deux prises utiles relient l'assemblage : jamais plus de 5 m d'une image à la suivante
        if P['seq'][i] != P['seq'][j] or not 0 < P['t'][j] - P['t'][i] < 90 or not 5.5 < math.hypot(P['x'][i] - P['x'][j], P['z'][i] - P['z'][j]) < 60: continue
        a, b = rang['pos'][i], rang['pos'][j]; der = i
        for k in rang['ordre'][a + 1:b]:
            if math.hypot(P['x'][k] - P['x'][der], P['z'][k] - P['z'][der]) > 3.6 and math.hypot(P['x'][k] - P['x'][j], P['z'][k] - P['z'][j]) > 2.: servis[int(k)] |= set(); der = k
    return vises, servis, (F, REFS, A, emps)
@functools.lru_cache(maxsize=1)
def _ordre(n): P = index(); o = np.lexsort((P['t'], P['seq'])); pos = np.empty(len(o), np.int64); pos[o] = np.arange(len(o)); return dict(ordre=o, pos=pos)
def O_T(P): return _ordre(len(P['x']))
def recale_un(i, P, F, REFS, A, emps, avant=None, qt=0.):
    """vraie pose d'un panorama -> fiche {pose, note, err, n…} ou {raison}"""
    if P['dens'][i] > 20:                                         # relevé de la Métropole : placé à 10-30 cm, accorde.py fait le reste
        im = pano.image_sd(P['id'][i]); x, z, cap = float(P['x'][i]), float(P['z'][i]), math.radians(float(P['cap'][i]))
        if im is None: return dict(raison='image absente')
        s = sol_ici((x, 0, z), F, A); pe = aplomb(im); return dict(raison='pas de mur connu autour') if not np.isfinite(s) else dict(pose=np.array([x, s + 2.1, z, cap, pe[0], pe[1]]), note=1., second=0., err=.05, n=9, t=int(P['t'][i]), dens=int(P['dens'][i]), seq=int(P['seq'][i]), dx=0., dz=0., dcap=0., h=2.1, pente=pe)
    x, z, cap = float(P['x'][i]), float(P['z'][i]), math.radians(float(P['cap'][i])) + qt; lib = dans_la_rue(x, z, emps, F, A)
    if lib is None: return dict(raison='position au milieu des immeubles')
    if avant is not None: xr, zr = x + avant[0], z + avant[1]
    else: k = int(np.argmax(np.minimum(lib[2], 6) - .25 * lib[3])); xr, zr = float(lib[0][k]), float(lib[1][k])
    vis = visibles(xr, zr, F, A, emps); pts = points(xr, zr, vis, F, REFS)
    if pts is None or len(pts[0]) < 90: return dict(raison='pas assez de murs connus autour')
    im = pano.image_sd(P['id'][i])
    if im is None: return dict(raison='image absente')
    sol = float(np.median([max(F[k]['s']) for k in vis])); tt = toits(xr, zr, vis, F, REFS); pente = aplomb(im); c, _ = candidats(im, x, z, cap, sol, pts, tt, lib, 2.0 if P['dens'][i] < 20 else 2.6, 3 if avant is not None else 6, pente, avant); best = None; fins = points(xr, zr, vis, F, REFS, 5000)
    for n, p in c[:1 if avant is not None else 3]:
        q, e, m = serre(im, p, fins, F); v = (e if e is not None else .3) + .25 * (c[0][0] - n)
        if math.hypot(q[0] - p[0], q[2] - p[2]) > 1.3: v += .3
        if best is None or v < best[0]: best = (v, q, e, m, n)
    _, q, e, m, n = best; return dict(pose=q, note=n, second=c[1][0] if len(c) > 1 else 0., err=e, n=m, t=int(P['t'][i]), dens=int(P['dens'][i]), seq=int(P['seq'][i]), dx=q[0] - x, dz=q[2] - z, dcap=q[3] - cap, h=q[1] - sol, pente=pente, quart=qt)
def sol_ici(p, F, A):
    """sol sous l'appareil, d'après le pied des murs voisins"""
    v = []
    for k in A.query_ball_point([p[0], p[2]], 22):
        f = F[k]; dx, dz = p[0] - f['o'][0], p[2] - f['o'][1]; w = dx * f['n'][0] + dz * f['n'][1]; u = min(max(dx * f['d'][0] + dz * f['d'][1], 0), f['L']); r = math.hypot(dx - f['d'][0] * u, dz - f['d'][1] * u)
        if w > .5 and r < 16: v.append((f['s'][0] + (f['s'][1] - f['s'][0]) * u / f['L'], 1 / (1 + r * r)))
    if not v: return np.nan
    v = np.array(v)[np.argsort([q[0] for q in v])]; c = np.cumsum(v[:, 1]); return float(v[np.searchsorted(c, c[-1] / 2), 0])
def bonne(d): return d.get('err') is not None and d['err'] < .11 and d['n'] >= 6 and d['note'] > .45
def quart(L, P, M):
    """l'azimut annoncé d'une séquence est parfois tourné d'un quart ou d'un demi-tour : on essaie les quatre sur quelques images -> correction (radians), notes"""
    from recale import _note
    F, REFS, A, emps = M; T = np.zeros(4); n = 0
    for i in L[::max(1, len(L) // 4)][:4]:
        x, z, cap = float(P['x'][i]), float(P['z'][i]), math.radians(float(P['cap'][i])); lib = dans_la_rue(x, z, emps, F, A)
        if lib is None: continue
        k = np.argsort(lib[3])[:70:2]; j = int(np.argmax(np.minimum(lib[2], 6) - .25 * lib[3])); vis = visibles(float(lib[0][j]), float(lib[1][j]), F, A, emps); pts = points(float(lib[0][j]), float(lib[1][j]), vis, F, REFS, 600); im = pano.image_sd(P['id'][i])
        if pts is None or len(pts[0]) < 90 or im is None: continue
        pe = aplomb(im); tt = toits(x, z, vis, F, REFS); s = float(np.median([max(F[v]['s']) for v in vis])); a, b, q = [v.ravel() for v in np.meshgrid(k, np.radians([-14, -7, 0, 7, 14]), np.arange(4), indexing='ij')]; po = np.c_[lib[0][a], np.full(len(a), s + 2.1), lib[1][a], cap + b + q * np.pi / 2, np.full(len(a), pe[0]), np.full(len(a), pe[1])]; v = _note(po, pts[0], pts[1], pts[2], contours_vite(cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), .8), 3.), ciel(im), tt[0], tt[1], .3); T += [v[q == r].max() for r in range(4)]; n += 1
    if not n: return 0., None
    T = T / n; r = int(T.argmax()); return (r * np.pi / 2 if r and T[r] > T[0] + .06 else 0.), T.round(2).tolist()
W_ = {}                                                           # état lu par les ouvriers
def _suite(L):
    """une séquence : chaque image part du décalage de la précédente"""
    P, M, t0, duree = W_['P'], W_['M'], W_['t0'], W_['duree']; F, REFS, A, emps = M; avant, der, D = None, None, {}; qt = 0.
    for i in L:
        if time.time() - t0 > duree: break
        if der is not None and (P['t'][i] - P['t'][der] > 40 or math.hypot(P['x'][i] - P['x'][der], P['z'][i] - P['z'][der]) > 60): avant = None
        d = recale_un(i, P, F, REFS, A, emps, avant, qt)
        if avant is not None and not bonne(d): d2 = recale_un(i, P, F, REFS, A, emps, None, qt); d = d2 if 'pose' in d2 and ('pose' not in d or (d2['err'] or .3) - .1 * d2['note'] < (d['err'] or .3) - .1 * d['note']) else d
        D[P['id'][i].decode()] = d
        if bonne(d) and P['dens'][i] < 20: avant, der = (d['dx'], d['dz'], d['dcap'], d['h']), i
        elif der is not None and P['t'][i] - P['t'][der] > 12: avant = None
    return D
def poses(I, J, rue=None, duree=1e9, par=5):
    from ensemble import carte, COEURS
    t0 = time.time(); os.makedirs(EQ + 'poses', exist_ok=True); p = f'{EQ}poses/s_{I}_{J}.pkl'; D = pickle.load(open(p, 'rb')) if os.path.exists(p) else {}; vises, servis, M = choisit(I, J, rue, par); P = index(); L = [i for i in servis if P['id'][i].decode() not in D]; sauve = lambda: (pickle.dump(D, open(p + '.tmp', 'wb'), protocol=4), os.replace(p + '.tmp', p))
    print((I, J), len(vises), 'façades à commerces,', len(servis), 'panoramas utiles,', len(L), 'à recaler', flush=True); L.sort(key=lambda i: (P['seq'][i], P['t'][i])); T = []
    for i in L:                                                   # morceaux de séquence d'au plus 16 images
        if T and P['seq'][i] == P['seq'][T[-1][-1]] and len(T[-1]) < 16: T[-1].append(i)
        else: T.append([i])
    W_.update(P=P, M=M, t0=t0, duree=duree); lot = max(1, COEURS * 6)
    for k in range(0, len(T), lot):
        for d in carte(_suite, T[k:k + lot], 1): D.update(d)
        sauve(); print(sum(P['id'][i].decode() in D for i in L), '/', len(L), round(time.time() - t0), 's', flush=True)
        if time.time() - t0 > duree: print('pause', flush=True); return 3
    E = [d for d in D.values() if 'pose' in d]; B = [d for d in E if bonne(d)]; R_ = collections.Counter(d['raison'] for d in D.values() if 'raison' in d); print(len(D), 'panoramas,', sum(d['dens'] > 20 for d in E), 'du relevé de la Métropole ;', len(B), 'recalés à moins de 11 cm ;', len(E) - len(B), 'douteux ;', dict(R_), round(time.time() - t0), 's', flush=True); return 0
