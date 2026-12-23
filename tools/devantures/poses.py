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
def recale_un(i, P, F, REFS, A, emps, avant=None):
    """vraie pose d'un panorama -> fiche {pose, note, err, n…} ou {raison}"""
    x, z, cap = float(P['x'][i]), float(P['z'][i]), math.radians(float(P['cap'][i])); lib = dans_la_rue(x, z, emps, F, A)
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
    _, q, e, m, n = best; return dict(pose=q, note=n, second=c[1][0] if len(c) > 1 else 0., err=e, n=m, t=int(P['t'][i]), dens=int(P['dens'][i]), seq=int(P['seq'][i]), dx=q[0] - x, dz=q[2] - z, dcap=q[3] - cap, h=q[1] - sol, pente=pente)
def bonne(d): return d.get('err') is not None and d['err'] < .11 and d['n'] >= 6 and d['note'] > .45
def poses(I, J, rue=None, duree=1e9, par=5):
    t0 = time.time(); os.makedirs(EQ + 'poses', exist_ok=True); p = f'{EQ}poses/s_{I}_{J}.pkl'; D = pickle.load(open(p, 'rb')) if os.path.exists(p) else {}; vises, servis, M = choisit(I, J, rue, par); F, REFS, A, emps = M; P = index(); L = [i for i in servis if P['id'][i].decode() not in D]; sauve = lambda: (pickle.dump(D, open(p + '.tmp', 'wb'), protocol=4), os.replace(p + '.tmp', p))
    print((I, J), len(vises), 'façades à commerces,', len(servis), 'panoramas utiles,', len(L), 'à recaler', flush=True); L.sort(key=lambda i: (P['seq'][i], P['t'][i])); avant, der = None, None
    for k, i in enumerate(L):
        if der is not None and (P['seq'][i] != P['seq'][der] or P['t'][i] - P['t'][der] > 40 or math.hypot(P['x'][i] - P['x'][der], P['z'][i] - P['z'][der]) > 60): avant = None
        d = recale_un(i, P, F, REFS, A, emps, avant)
        if avant is not None and not bonne(d): d2 = recale_un(i, P, F, REFS, A, emps); d = d2 if 'pose' in d2 and ('pose' not in d or (d2['err'] or .3) - .1 * d2['note'] < (d['err'] or .3) - .1 * d['note']) else d
        D[P['id'][i].decode()] = d
        if bonne(d): avant, der = (d['dx'], d['dz'], d['dcap'], d['h']), i
        elif der is not None and P['t'][i] - P['t'][der] > 12: avant = None
        if k % 10 == 9: sauve(); print(k + 1, '/', len(L), round(time.time() - t0), 's', flush=True)
        if time.time() - t0 > duree: sauve(); print('pause', flush=True); return 3
    sauve(); E = [d for d in D.values() if 'pose' in d]; B = [d for d in E if bonne(d)]; R_ = collections.Counter(d['raison'] for d in D.values() if 'raison' in d); print(len(D), 'panoramas,', len(B), 'recalés à moins de 11 cm', '(erreur médiane', round(float(np.median([d['err'] for d in B])), 3) if B else '-', 'm sur des fenêtres gardées à part) ;', len(E) - len(B), 'douteux ;', dict(R_), round(time.time() - t0), 's', flush=True); return 0
