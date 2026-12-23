"""Les lots d'un secteur recalés sur les photos de rue : vraies largeurs, vraies couleurs, vraies enseignes. Appelé par publie.py quand raw/eq_devantures/robes/r_I_J.pkl existe.
  habille(I, J, T, im) -> entrées du paquet (pages p0, p1… en WebP) ; complète im sur place (u0, u1, dv, vu)
  python3 tools/devantures/habille.py planche I,J sortie.jpg "Rue Victor Hugo"        contrôle : photo redressée, lots et mesures dessinés dessus"""
import pickle, time, collections, json, itertools
from enseignes import *
from enseignes import _med, _ecart
from robes import deballe
from rattache import portes_sures
AT = 1024; PX = 64                                                # côté des pages, px par mètre des enseignes
@functools.lru_cache(maxsize=3)
def photos(I, J): p = f'{EQ}robes/r_{I}_{J}.pkl'; return pickle.load(open(p, 'rb')) if os.path.exists(p) else {}
def eclairage(r, f, te):
    """de la photo à la couleur vraie : le mur des étages vu dans la bande, comparé à la teinte relevée par FAÇADES-PHOTO -> gains (b, v, r)"""
    s = cv2.resize(r['seg'], r['net'].shape[1::-1], interpolation=cv2.INTER_NEAREST); y = r['y1'] - (np.arange(s.shape[0]) + .5) / r['ppm']; m = (s == 2) & r['vu'] & ~r['bouche'] & (y > max(f['s']) + 3.0)[:, None]
    if m.sum() < 1500: m = (s == 2) & r['vu']
    if m.sum() < 1500 or not te: return np.array([1.25, 1.25, 1.25])
    q = np.float32(te[::-1]) / np.maximum(_med(r['net'], m), 12); g = float(q.mean()); return np.clip(g + .55 * (q - g), .7, 2.8)
def coul(v, g): return [int(np.clip(round(float(c)), 0, 255)) for c in (np.asarray(v, float) * g)[::-1]]
def place(lots, r, f, L):
    """recale les lots d'une façade -> (lots, part des noms lus)"""
    T = [t for t in r['textes'] if t[5] > .5 and t[3] - t[2] > .07]; q = [dict(l) for l in lots]; lus = 0
    for l in q:
        if l['t'] != 'boutique' or not l.get('nom'): continue
        m = (l['u0'] + l['u1']) / 2; d = max(3.2, (l['u1'] - l['u0']) / 2 + 1.2); pres = [t for t in T if abs((t[0] + t[1]) / 2 - m) < d]; best = (0, [], [])
        for K, seuil in ((pres, .58), ([t for t in T if abs((t[0] + t[1]) / 2 - m) < 14], .74)):      # là où on l'attend, un mot à moitié lu suffit ; plus loin, il faut le nom
            v, k = accord(l['nom'], K)
            if v >= seuil and v > best[0] + .1: best = (v, k, K)
        if not best[1]: continue
        X = [best[2][i] for i in best[1]]; c = np.median([(x[0] + x[1]) / 2 for x in X]); X = [t for t in X if abs((t[0] + t[1]) / 2 - c) < 5] or X[:1]; l['_txt'] = (min(t[0] for t in X), max(t[1] for t in X)); l['_lu'] = round(float(best[0]), 2); lus += 1
    o = lambda l: sum(l['_txt']) / 2 if l.get('_txt') else (l['u0'] + l['u1']) / 2
    b = [l for l in q if l['t'] == 'boutique']; b2 = sorted(b, key=o)             # deux voisins inversés dans la carte : la photo tranche
    if b2 != b and all(l.get('_txt') for l, m in zip(b, b2) if l is not m): it = iter(b2); q = [next(it) if l['t'] == 'boutique' else l for l in q]
    P, _ = portes_sures(f); P = [(p[0] - p[1], p[0] + p[1]) for p in P]; B = [l for l in q if l['t'] not in ('porte', 'cochere')]; O = [l for l in q if l['t'] in ('porte', 'cochere')]; anon = [l for l in B if l['t'] == 'boutique' and not l.get('nom') and not l.get('id')]; best = None
    for sans in ((), anon) if anon else ((),):                   # une vitrine sans nom, lue de haut en 2018, ne reste que si la photo la montre
        L_ = [l for l in B if not any(l is x for x in sans)]
        for rangs in itertools.combinations_with_replacement(range(len(L_) + 1), len(O)) if len(O) < 3 else [tuple(sum(l['u0'] < o_['u0'] for l in L_) for o_ in O)]:      # la porte d'allée se cherche entre deux boutiques
            z = [];
            for i in range(len(L_) + 1): z += [o_ for o_, k in zip(O, rangs) if k == i] + L_[i:i + 1]
            U, c, pr = unites(r, f, z, P); c += .5 * len(sans)
            if best is None or c < best[0] - 1e-6: best = (c, z, U, pr)
    _, q, U, pr = best
    for l, (a, b_) in zip(q, U):
        vu = pr['vu'][int(a / .05):int(b_ / .05) + 1].mean() if b_ > a else 0
        if vu > .6: l['u0'], l['u1'], l['_mes'] = a, min(b_, L), 1
    for x, y in zip(q[:-1], q[1:]):                               # un lot vu et son voisin non vu ne se chevauchent pas
        if x['u1'] > y['u0'] - .04: m = x['u1'] if x.get('_mes') and not y.get('_mes') else y['u0'] if y.get('_mes') and not x.get('_mes') else (x['u1'] + y['u0']) / 2; x['u1'], y['u0'] = round(min(x['u1'], m - .02), 2), round(max(y['u0'], m + .02), 2)
    return [l for l in q if l['u1'] - l['u0'] > .5], lus
class Pages:
    """range les images d'enseignes dans des pages de 1024 px, par étagères"""
    def __init__(s): s.p, s.y, s.x, s.h = [], 0, 0, 0
    def ajoute(s, z):
        h, w = z.shape[:2]
        if w > AT - 4: z = cv2.resize(z, (AT - 4, max(8, round(h * (AT - 4) / w))), interpolation=cv2.INTER_AREA); h, w = z.shape[:2]
        if s.x + w + 4 > AT: s.x, s.y, s.h = 0, s.y + s.h + 4, 0
        if not s.p or s.y + h + 4 > AT: s.p.append(np.zeros((AT, AT, 3), np.uint8)); s.x = s.y = s.h = 0
        q = cv2.copyMakeBorder(z, 2, 2, 2, 2, cv2.BORDER_REPLICATE); s.p[-1][s.y:s.y + h + 4, s.x:s.x + w + 4] = q; t = [len(s.p) - 1, s.x + 2, s.y + 2, w, h]; s.x += w + 4; s.h = max(s.h, h); return t
    def sort(s): return {f'p{k}': (cv2.imencode('.webp', p, [cv2.IMWRITE_WEBP_QUALITY, 82])[1].tobytes(), 'image/webp') for k, p in enumerate(s.p)}
def habille(I, J, T, im, garde=None):
    X = photos(I, J); F = {(b['id'], f['k']): f for b in fiche(I, J) for f in b['fa']}; TE = {b['id']: b.get('te') for t in T.values() for b in t['im']}; pages = Pages(); n = collections.Counter(); r2 = lambda v: round(float(v), 2)
    for b, L in im.items():
        for fa in L:
            q, f = X.get(f"{b}/{fa['k']}"), F.get((b, fa['k']))
            if q is None or f is None or 'net' not in q: continue
            r = deballe(q); fa['lots'], lus = place(fa['lots'], r, f, fa['L']); g = eclairage(r, f, TE.get(b)); fa['ph'] = time.strftime('%Y-%m', time.gmtime(r['date'])); n['façades'] += 1; n['noms lus'] += lus; portes = [(l['u0'], l['u1']) for l in fa['lots'] if l['t'] in ('porte', 'cochere')]
            for l in fa['lots']:
                l.pop('_txt', None); lu = l.pop('_lu', None); mes = l.pop('_mes', None)
                if lu: l['lu'] = lu; l['conf'] = 2
                if l['t'] != 'boutique' or not mes or l.get('co'): continue
                d = mesure(r, f, l, portes)
                if not d: continue
                n['devantures mesurées'] += 1; dv = {}
                for k in ('fond', 'let', 'coffre', 'menuiserie', 'soub'):
                    if d.get(k) is not None: dv[k] = coul(d[k], g)
                for k in ('portes', 'glaces'): dv[k] = [[r2(v) for v in p] for p in d.get(k, [])]
                if 'bandeau' in d:
                    u0, u1, y0, y1 = d['bandeau']; txt = d['_txt']; bon = lu or l.get('nom') and accord(l['nom'], [(0, 0, 0, 0, txt, 1)])[0] > .5
                    if bon or not l.get('nom'):
                        dv['bandeau'] = [r2(v) for v in (u0, u1, y0, y1)]; pp = r['ppm']; z = r['net'][int((r['y1'] - y1) * pp):int((r['y1'] - y0) * pp), int((u0 + .4) * pp):int((u1 + .4) * pp)]
                        if z.shape[0] > 8 and z.shape[1] > 24 and bon and l.get('etat') != 'vide': dv['tex'] = pages.ajoute(np.clip(cv2.resize(z, None, fx=PX / pp, fy=PX / pp, interpolation=cv2.INTER_AREA) * g[None, None], 0, 255).astype(np.uint8) if pp != PX else np.clip(z * g[None, None], 0, 255).astype(np.uint8)); n['enseignes'] += 1
                    else: l['autre'] = txt[:60]; n['autre nom lu'] += 1
                l['dv'] = dv
            if garde is not None: garde[f"{b}/{fa['k']}"] = (r, f, fa, g)
    print('  photos :', dict(n), len(pages.p), 'pages', flush=True); return pages.sort()
def dessine(r, f, fa, ppm=36):
    """la bande nette et, dessous, ce qui en a été lu"""
    k = ppm / r['ppm']; A = cv2.resize(r['net'], None, fx=k, fy=k, interpolation=cv2.INTER_AREA); B = np.full_like(A, 235); X = lambda u: int((u + .4) * ppm); Y = lambda y: int((r['y1'] - y) * ppm); C = A.copy(); s = max(f['s'])
    for l in fa['lots']:
        c = (0, 200, 0) if l.get('lu') else (0, 200, 255) if l.get('nom') else (255, 120, 0); d = l.get('dv') or {}; y1 = fa.get('y') or s + 3.6; y1 = y1 if y1 > s + 2 else s + 3.6; cv2.rectangle(C, (X(l['u0']), Y(s + 3.6)), (X(l['u1']), Y(s)), c, 2)
        if l['t'] == 'boutique':
            cv2.rectangle(B, (X(l['u0']), Y(s + 3.6)), (X(l['u1']), Y(s)), tuple(map(int, (d.get('coffre') or [200, 200, 200])[::-1])), -1)
            for p in d.get('glaces', []): cv2.rectangle(B, (X(p[0]), Y(p[3])), (X(p[1]), Y(p[2])), (90, 80, 70), -1)
            for p in d.get('portes', []): cv2.rectangle(B, (X(p[0]), Y(p[3])), (X(p[1]), Y(p[2])), (60, 60, 160), -1)
            if d.get('bandeau'): b = d['bandeau']; cv2.rectangle(B, (X(b[0]), Y(b[3])), (X(b[1]), Y(b[2])), tuple(map(int, d['fond'][::-1])), -1); cv2.rectangle(C, (X(b[0]), Y(b[3])), (X(b[1]), Y(b[2])), (255, 0, 255), 1)
        elif l['t'] in ('porte', 'cochere'): cv2.rectangle(B, (X(l['u0']), Y(s + 2.6)), (X(l['u1']), Y(s)), (40, 70, 110), -1)
        cv2.putText(B, ((l.get('nom') or l.get('num') or l['t']) + (f" {l['lu']}" if l.get('lu') else ''))[:34].encode('ascii', 'replace').decode(), (X(l['u0']) + 3, 14), 0, .42, (0, 0, 0), 1, cv2.LINE_AA)
    for t in r['textes']: cv2.rectangle(C, (X(t[0]), Y(t[3])), (X(t[1]), Y(t[2])), (255, 255, 0), 1)
    return np.concatenate([A, C, B], 0)
if __name__ == '__main__':
    import tuiles as tu; from corrige_tuiles import corrige
    a = sys.argv[1:]; I, J = map(int, a[1].split(',')); T = tu.lit(f'{tu.FAC}s_{I}_{J}.pk')[0]; corrige(T, I, J); rue = a[3] if len(a) > 3 else None; G = {}; X = photos(I, J); im = {}
    for t in T.values():
        for b in t['im']:
            for k, fa in enumerate(b['f']):
                if f"{b['id']}/{k}" in X and fa.get('rd') and (not rue or fa.get('r') == rue): im.setdefault(b['id'], []).append(dict(o=fa['o'], L=fa['L'], y=fa['rd']['y'], lots=fa['rd']['lots'], k=k))
    E = habille(I, J, T, im, G); L = [dessine(r, f, fa) for r, f, fa, g in G.values()]
    for i in range(0, len(L), 5): q = L[i:i + 5]; w = max(z.shape[1] for z in q); cv2.imwrite(a[2].replace('.jpg', f'_{i // 5}.jpg'), np.concatenate([cv2.copyMakeBorder(z, 0, 10, 0, w - z.shape[1], cv2.BORDER_CONSTANT) for z in q], 0), [1, 86])
    for k, v in E.items(): open(a[2].replace('.jpg', f'_{k}.webp'), 'wb').write(v[0])
    for c, (r, f, fa, g) in G.items(): print(c, fa['ph'], 'gain', np.round(g, 2), [(l['t'], l.get('nom'), l['u0'], l['u1'], l.get('lu'), l.get('autre')) for l in fa['lots']], 'textes', [t[4] for t in r['textes']])
