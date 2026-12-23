"""Export PROVISOIRE (photos brutes, ouvertures en grille) : sert à démarrer façades-3D et boutiques. L'équipe façades-photo le remplace.
  tools/verrou.sh python3 tools/facades/export_v0.py [I,J …]   (sans argument : quelques secteurs du centre)"""
import sys, os, pickle, math, hashlib, collections, numpy as np, cv2, functools
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [R + '/tools/ville', R + '/tools/facades']
from paquet import ecrit; from atlas import range_
B = pickle.load(open('/home/claude/raw/ville/immeubles.pkl', 'rb'))
TX0, TZ0 = -1280, -2176
@functools.lru_cache(maxsize=60)
def image(p): return cv2.imread(p)
def ortho(f, ppm):
    w, h = max(1, round(f['L'] * ppm)), max(1, round((f['v1'] - f['v0']) * ppm))
    out = np.zeros((h, w, 3), np.uint8); fait = np.zeros((h, w), np.uint8)
    for s in f['src']:
        im = image(s['tex']); 
        if im is None: continue
        H, W = im.shape[:2]; M = s['M']                     # u = px/ppm, y = v1 - py/ppm
        A = np.array([[M[0, 0] / ppm * W, -M[0, 1] / ppm * W, (M[0, 1] * f['v1'] + M[0, 2]) * W - .5], [-M[1, 0] / ppm * H, M[1, 1] / ppm * H, (1 - M[1, 1] * f['v1'] - M[1, 2]) * H - .5]])
        k = np.sqrt(abs(np.linalg.det(A[:, :2])))
        src = im
        if k > 1.7:                                          # réduit d'abord pour éviter le grain
            n = 1 / k; src = cv2.resize(im, None, fx=n, fy=n, interpolation=cv2.INTER_AREA); A = A * n
        t = cv2.warpAffine(src, A, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        m = np.zeros((h, w), np.uint8); q = np.c_[s['poly'][:, 0] * ppm, (f['v1'] - s['poly'][:, 1]) * ppm]
        cv2.fillPoly(m, [np.round(q).astype(np.int32)], 255); m[fait > 0] = 0
        out[m > 0] = t[m > 0]; fait |= m
    if not fait.any(): return None
    return bouche(out, fait)
def bouche(im, m):
    if (m > 0).all(): return im
    a, b = im.astype(np.float32), (m > 0).astype(np.float32)
    pa, pb = [a * b[..., None]], [b]
    while min(pb[-1].shape) > 2: pa.append(cv2.resize(pa[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)); pb.append(cv2.resize(pb[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    c = pa[-1] / np.maximum(pb[-1], 1e-4)[..., None]
    for x, y in zip(pa[-2::-1], pb[-2::-1]):
        c = cv2.resize(c, (y.shape[1], y.shape[0]), interpolation=cv2.INTER_LINEAR); y = y[..., None]; c = np.where(y > 1e-3, x / np.maximum(y, 1e-3), c)
    return np.clip(c, 0, 255).astype(np.uint8)
def al(s): return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xffffffff
def r2(v): return round(float(v), 2)
def matiere(b): 
    t = b['toit'] or ''; return 'ardoise' if t.startswith('ARDOISES') and 'TUILES' not in t else 'zinc' if 'ZINC' in t and 'TUILES' not in t else 'toit_bitume' if t.startswith('BETON') else 'tuile_canal'
sect = collections.defaultdict(lambda: collections.defaultdict(list))
for b in B:
    i, j = int((b['c'][0] - TX0) // 128), int((b['c'][1] - TZ0) // 128); sect[(i >> 2, j >> 2)][(i, j)].append(b)
veut = [tuple(map(int, a.split(','))) for a in sys.argv[1:]] or [(2, 3), (2, 4), (1, 3), (1, 4)]
if sys.argv[1:] == ['tout']: veut = sorted(sect)
PP, PL = 10, 2.5                                              # pixels par mètre : proche, lointain
for S in veut:
    pr, lo, tuiles = [], [], {}
    for (i, j), L in sorted(sect[S].items()):
        im = []
        for b in L:
            o = dict(id=b['id'], adr=b['adr'], an=b['an'], niv=b['niv'], st=b['style'], us=b['usage'], vo=b['volets'], y0=r2(b['y0']), h=r2(b['h']), te=[205, 190, 165], tt=[165, 95, 70], f=[], t=[])
            cols = []
            for f in b['facades']:
                H = f['v1'] - f['v0']; s = f['sol'] or (f['v0'], f['v0'])
                e = dict(c=dict(rue=0, cour=1, pignon=2)[f['cl']], o=[r2(v) for v in f['o']], d=[round(v, 5) for v in f['d']], L=r2(f['L']), p=[[r2(u), r2(v)] for u, v in f['poly']], tr=[[[r2(u), r2(v)] for u, v in t] for t in f['trous']], s=[r2(s[0]), r2(s[1])], r=f.get('rue'), px=None, lo=None, rd=None, ou=[], li=[])
                g = ortho(f, PL)
                if g is not None:
                    lo.append((e, 'lo', g)); 
                    if f['cl'] == 'rue' and H > 6: cols.append((np.median(g.reshape(-1, 3), 0)[::-1], f['L'] * H))
                bas = min(f['v0'], *s) if f['sol'] else f['v0']; auf = f['v0'] - max(s) < 1.5
                if f['cl'] == 'rue' and H > 2.5 and f['L'] > 1.2:
                    g = ortho(f, PP)
                    if g is not None: pr.append((e, 'px', g))
                    if auf:
                        rh = 4.2 if b['style'] in ('haussmann', 'classique', 'canut') else 3.4
                        yr = max(s) + min(rh, max(2.6, H)); lots = []
                        bo = sorted([q for q in f['boutiques']], key=lambda q: q['u'])
                        n = max(1, round(f['L'] / 4.5)); w = f['L'] / n; libre = [None] * n
                        for q in bo:
                            k = min(n - 1, int(q['u'] / w)); k = k if libre[k] is None else next((z for z in range(n) if libre[z] is None), None)
                            if k is not None: libre[k] = q
                        for k in range(n):
                            q = libre[k]; t = 'boutique' if q else 'porte' if k == n // 2 and f['L'] > 6 else 'fenetre' if f['L'] > 3 else 'mur'
                            d = dict(u0=r2(k * w), u1=r2((k + 1) * w), t=t)
                            if q: d.update({z: q[z] for z in ('nom', 'cat', 'cuisine', 'terrasse') if z in q})
                            lots.append(d)
                        e['rd'] = dict(y=r2(min(yr, f['v1'])), lots=lots)
                    if H > 6:
                        y0 = e['rd']['y'] if e['rd'] else f['v0'] + .4; nn = max(1, round((f['v1'] - y0) / 3.3)); eh = (f['v1'] - y0) / nn; nc = max(1, round(f['L'] / 2.7)); w = f['L'] / nc
                        for a in range(nn):
                            for c in range(nc): e['ou'].append(['f', r2((c + .5) * w - .55), r2(y0 + a * eh + .75), 1.1, r2(min(2.0, eh - 1.1)), dict(v='persienne' if b['style'] == 'classique' else 'jalousie', vf=round(al(b['id'] + str(a * 99 + c)) ** 3, 2), cv=[150, 150, 145], b='garde', e='chambranle', a=0)])
                        e['li'] = [['corniche', r2(f['v1'] - .5), 0, e['L'], .45, .5], ['bandeau', r2(y0), 0, e['L'], .12, .25]]
                o['f'].append(e)
            for t in b['toits']:
                e = dict(p=[[r2(v) for v in q] for q in t['r']], tr=[[[r2(v) for v in q] for q in z] for z in t['trous']], m=matiere(b), lo=None); o['t'].append(e)
                if t['tex'] is None or len(t['r']) < 3: continue
                g = image(t['tex'])
                if g is None: continue
                Hh, Ww = g.shape[:2]; q = np.c_[t['uv'][0][:, 0] * Ww, (1 - t['uv'][0][:, 1]) * Hh]; r = t['r']
                a3 = np.linalg.norm(sum(np.cross(r[k] - r[0], r[k + 1] - r[0]) for k in range(1, len(r) - 1))) / 2; a2 = cv2.contourArea(q.astype(np.float32))
                if a3 < .2 or a2 < 4: continue
                k = min(1, PL * math.sqrt(a3 / a2)); x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 2, 0); x1, y1 = np.ceil(q.max(0)).astype(int) + 2
                c = g[y0:y1, x0:x1]; m = np.zeros(c.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(q - [x0, y0]).astype(np.int32)], 255); c = bouche(c, m) if min(c.shape[:2]) > 4 else c
                w, h = max(2, round(c.shape[1] * k)), max(2, round(c.shape[0] * k)); d = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA)
                lo.append((e, ('toit', (q - [x0, y0]) * [w / c.shape[1], h / c.shape[0]]), d))
            if cols: o['te'] = [int(v) for v in np.average([c for c, _ in cols], axis=0, weights=[w for _, w in cols])]
            im.append(o)
        tuiles[f't_{i}_{j}'] = im
    def pages(L, W, H, pre, q):
        pos, hs = range_([(min(W - 4, g.shape[1]), min(H - 4, g.shape[0])) for _, _, g in L], W, H)
        P = [np.zeros((h, W, 3), np.uint8) for h in hs]
        for (e, k, g), (n, x, y) in zip(L, pos):
            if g.shape[1] > W - 4 or g.shape[0] > H - 4: g = cv2.resize(g, (min(W - 4, g.shape[1]), min(H - 4, g.shape[0])), interpolation=cv2.INTER_AREA)
            h, w = g.shape[:2]; b2 = cv2.copyMakeBorder(g, 2, 2, 2, 2, cv2.BORDER_REPLICATE); P[n][y - 2:y + h + 2, x - 2:x + w + 2] = b2
            if isinstance(k, tuple): e['lo'] = [n, [[round(float(a + x), 1), round(float(c + y), 1)] for a, c in k[1]]]
            else: e[k] = [n, x, y, w, h]
        return {f'{pre}_{n}': (cv2.imencode('.webp', p, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes(), 'webp') for n, p in enumerate(P)}
    os.makedirs(R + '/public/ville/facades', exist_ok=True)
    il = pages(lo, 2048, 2048, 'lo', 72); ip = pages(pr, 2048, 2048, 'px', 70)
    ecrit(f'{R}/public/ville/facades/s_{S[0]}_{S[1]}.pk', {**{k: (dict(v=1, im=v), 'json.gz') for k, v in tuiles.items()}, **il})
    ecrit(f'{R}/public/ville/facades/p_{S[0]}_{S[1]}.pk', ip)
    print(S, sum(len(v) for v in tuiles.values()), 'immeubles', len(il), 'pages loin', len(ip), 'pages proches', [round(os.path.getsize(f'{R}/public/ville/facades/{a}_{S[0]}_{S[1]}.pk') / 1e6, 1) for a in 'sp'], 'Mo', flush=True)
