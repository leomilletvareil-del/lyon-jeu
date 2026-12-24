"""Les lots d'un secteur recalés sur les photos de rue : vraies largeurs, vraies couleurs, vraies enseignes, et la photo entière comme devanture. Appelé par publie.py quand raw/eq_devantures/robes/r_I_J.pkl existe.
  habille(I, J, im, TE) -> { nom de fichier : octets } (pages r_I_J_<p>.webp et b_I_J_<p>.webp) ; complète im sur place (u0, u1, dv, lu, photo)
  python3 tools/devantures/habille.py planche I,J sortie.jpg "Rue Victor Hugo"        contrôle : photo redressée, matière et trous
Une vitrine douteuse n'est pas livrée : le dessin de BOUTIQUES prend sa place."""
import pickle, time, collections, json, itertools, io
from peau import *
PXM = int(os.environ.get('LYON_PXM', '64')); PAGE = 2048; MARGE = 8; QP = int(os.environ.get('LYON_QP', '60')); RECENT = 1735689600      # 1er janvier 2025
@functools.lru_cache(maxsize=3)
def photos(I, J): p = f'{EQ}robes/r_{I}_{J}.pkl'; return pickle.load(open(p, 'rb')) if os.path.exists(p) else {}
def deballe(q):
    r = dict(q); r['net'] = cv2.imdecode(np.frombuffer(q['net'], np.uint8), 1); v = cv2.resize(cv2.imdecode(np.frombuffer(q['vu'], np.uint8), 0), r['net'].shape[1::-1], interpolation=cv2.INTER_NEAREST); r['vu'], r['bouche'] = v > 50, v > 150; r['ouv'] = {k: np.float32(x) for k, x in q['ouv'].items()}; r['seg'] = cv2.imdecode(np.frombuffer(q['seg'], np.uint8), 0); return r
r2 = lambda v: round(float(v), 2)
def place(lots, r, f, L):
    """recale les lots d'une façade -> (lots, noms lus)"""
    T = [t for t in r['textes'] if t[5] > .5 and t[3] - t[2] > .07]; q = [dict(l) for l in lots]; lus = 0
    for l in q:
        if l['t'] != 'boutique' or not l.get('nom'): continue
        m = (l['u0'] + l['u1']) / 2; d = max(3.2, (l['u1'] - l['u0']) / 2 + 1.2); pres = [t for t in T if abs((t[0] + t[1]) / 2 - m) < d]; best = (0, [], [])
        for K, seuil in ((pres, .58), ([t for t in T if abs((t[0] + t[1]) / 2 - m) < 14], .74)):      # là où on l'attend, un mot à moitié lu suffit ; plus loin, il faut le nom
            v, k = accord(l['nom'], K)
            if v >= seuil and v > best[0] + .1: best = (v, k, K)
        if not best[1]:                                           # seul le métier est écrit, là où on l'attend, et aucun voisin ne fait le même
            k = metier_lu(l.get('cat'), pres)
            autres = [w for i in k for w in mots(pres[i][4]) if len(w) > 3 and w not in VIDES and dedans(w, METIERS.get((l.get('cat') or '').split(';')[0], '').replace(' ', '')) < .75]
            if k and not autres and sum(o_.get('cat') == l.get('cat') for o_ in lots if o_['t'] == 'boutique') == 1: best = (.6, k, pres)
            else: continue
        X = [best[2][i] for i in best[1]]; c = np.median([(x[0] + x[1]) / 2 for x in X]); X = [t for t in X if abs((t[0] + t[1]) / 2 - c) < 5] or X[:1]; l['_txt'] = (min(t[0] for t in X), max(t[1] for t in X)); l['_lu'] = round(float(best[0]), 2); lus += 1
    o = lambda l: sum(l['_txt']) / 2 if l.get('_txt') else (l['u0'] + l['u1']) / 2
    b = [l for l in q if l['t'] == 'boutique']; b2 = sorted(b, key=o)             # deux voisins inversés dans la carte : la photo tranche
    if b2 != b and all(l.get('_txt') for l, m in zip(b, b2) if l is not m): it = iter(b2); q = [next(it) if l['t'] == 'boutique' else l for l in q]
    P, _ = portes_sures(f); P = [(p[0] - p[1], p[0] + p[1]) for p in P if p[3] != 'numero']; B = [l for l in q if l['t'] not in ('porte', 'cochere')]; O = [l for l in q if l['t'] in ('porte', 'cochere')]; anon = [l for l in B if l['t'] == 'boutique' and not l.get('nom') and not l.get('id')]; best = None
    for sans in ((), anon) if anon else ((),):                   # une vitrine sans nom, lue de haut en 2018, ne reste que si la photo la montre
        L_ = [l for l in B if not any(l is x for x in sans)]
        for rangs in itertools.combinations_with_replacement(range(len(L_) + 1), len(O)) if len(O) < 3 and len(L_) < 7 else [tuple(sum(l['u0'] < o_['u0'] for l in L_) for o_ in O)]:      # la porte d'allée se cherche entre deux boutiques
            z = []
            for i in range(len(L_) + 1): z += [o_ for o_, k in zip(O, rangs) if k == i] + L_[i:i + 1]
            U, c, pr = unites(r, f, z, P); c += .5 * len(sans)
            if best is None or c < best[0] - 1e-6: best = (c, z, U, pr)
    _, q, U, pr = best
    for l, (a, b_) in zip(q, U):
        vu = pr['vu'][int(a / .05):int(b_ / .05) + 1].mean() if b_ > a else 0
        if vu > .6: l['u0'], l['u1'], l['_mes'] = r2(a), r2(min(b_, L)), 1
    for x, y in zip(q[:-1], q[1:]):                               # un lot vu et son voisin non vu ne se chevauchent pas
        if x['u1'] > y['u0'] - .04: m = x['u1'] if x.get('_mes') and not y.get('_mes') else y['u0'] if y.get('_mes') and not x.get('_mes') else (x['u1'] + y['u0']) / 2; x['u1'], y['u0'] = r2(min(x['u1'], m - .02)), r2(max(y['u0'], m + .02))
    return [l for l in q if l['u1'] - l['u0'] > .5], lus
def cale(r, f, ou):
    """les fenêtres du premier étage vues en haut de la bande tombent-elles sur celles de l'immeuble ? -> (décalage en m, échelle, accord de 0 à 1) ; accord None si l'on ne peut pas juger"""
    s = max(f['s']); y0, y1 = s + 3.7, r['y1'] - .1; n = int(f['L'] / .05); E = np.zeros(n, np.float32); us = (np.arange(n) + .5) * .05
    for t, u, y, w, h, *_ in ou or []:
        c = min(y + h, y1) - max(y, y0)
        if c > .5: E[(us > u) & (us < u + w)] = 1.
    if E.mean() < .08 or E.mean() > .8 or f['L'] < 4: return 0., 1., None
    S = r['seg']; kx = S.shape[1] / r['net'].shape[1] * r['ppm']; ky = S.shape[0] / r['net'].shape[0] * r['ppm']; a, b = int(max(0, (r['y1'] - y1) * ky)), int((r['y1'] - y0) * ky); g = cv2.cvtColor(cv2.resize(r['net'], (S.shape[1], S.shape[0]), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)[a:b]; O = np.isin(S[a:b], (3, 7, 8)).mean(0) + .5 * np.clip((np.median(g) - g) / 60, 0, 1).mean(0); V = cv2.resize(r['vu'].astype(np.uint8), (S.shape[1], S.shape[0]), interpolation=cv2.INTER_NEAREST)[a:b].mean(0) > .5; best = (-1, 0., 1.); nul = -1
    for sc in (.94, .97, 1., 1.03, 1.06):
        for d in np.arange(-1.5, 1.51, .1):
            x = ((us - f['L'] / 2) * sc + f['L'] / 2 + d + .4) * kx; k = np.clip(x.astype(int), 0, len(O) - 1); m = V[k] & (x >= 0) & (x < len(O))
            if m.mean() < .5: continue
            e, o = E[m] - E[m].mean(), O[k][m] - O[k][m].mean(); c = float((e * o).sum() / (np.sqrt((e * e).sum() * (o * o).sum()) + 1e-6)) - .03 * abs(d) - .8 * abs(sc - 1); nul = c if sc == 1. and abs(d) < .01 else nul
            if c > best[0]: best = (c, float(d), sc)
    return best[1], best[2], best[0]
def deplace(r, f, d, sc):
    """la bande ramenée sur la façade : l'abscisse u du mur est vue en (u - L/2) * sc + L/2 + d"""
    if abs(d) < .06 and sc == 1.: return r
    pp, L, l = r['ppm'], f['L'], r['net'].shape[1]; A = lambda p, w: np.float32([[sc, 0, ((L / 2 * (1 - sc) + d + .4) - .4 * sc) * p], [0, 1, 0]]); q = dict(r); go = lambda z, p, fl: cv2.warpAffine(z, A(p, 0), z.shape[1::-1], flags=fl | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    q['net'] = go(r['net'], pp, cv2.INTER_CUBIC); q['seg'] = go(r['seg'], pp * r['seg'].shape[1] / l, cv2.INTER_NEAREST)
    for k in ('vu', 'bouche'): q[k] = cv2.warpAffine(r[k].astype(np.uint8), A(pp, 0), (l, r['net'].shape[0]), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP, borderValue=0) > 0
    n = len(r['ouv']['vitrine']); us = (np.arange(n) + .5) * .05; k = np.clip((((us - L / 2) * sc + L / 2 + d) / .05).astype(int), 0, n - 1); q['ouv'] = {a: b[k] for a, b in r['ouv'].items()}; inv = lambda u: (u - d - L / 2) / sc + L / 2; q['textes'] = [(inv(t[0]), inv(t[1]), *t[2:]) for t in r['textes']]; return q
def intrus_restants(r, f):
    """passants et véhicules encore visibles sur la bande nette : effacés, ou la vitrine est refusée"""
    import lecteur
    net, pp = r['net'], r['ppm']; h, w = net.shape[:2]; y0 = max(0, int((r['y1'] - max(f['s']) - 3.4) * pp)); z = net[y0:]; c = z.shape[0]; n = 0; V = r['vu'].copy()
    for x in range(0, max(1, w - c // 3), int(c * .85)):
        for k, s, a, b, d, e in lecteur._yolo(z[:, x:x + int(c * 1.15)], .3):
            if k in (0, 1, 2, 3, 5, 7) and (e - b) > .25 * c: m = int(.05 * (d - a)) + 2; V[y0 + max(0, int(b) - m):y0 + int(e) + m, max(0, x + int(a) - m):x + int(d) + m] = False; n += 1
    return dict(r, vu=V), n
def nettete(g):
    """détail fin de l'image à PXM px par mètre : une photo floue ou prise de trop loin n'en a pas"""
    return float(np.percentile(np.abs(cv2.Laplacian(cv2.GaussianBlur(g, (0, 0), .7), cv2.CV_32F)), 92))
G_ = {}
def _expo(c):
    q, f, te = G_['X'][c], G_['F'][c], G_['TE'].get(c.split('/')[0]); r = deballe(q); _, g = neutre(r, f, te); return c, None if g is None else g.tolist()
def _facade(t):
    c, fa, k = t; q, f, te = G_['X'][c], G_['F'][c], G_['TE'].get(c.split('/')[0]); r = deballe(q); st = collections.Counter()
    if abs(r['net'].shape[1] / r['ppm'] - .8 - f['L']) > .15: raise ValueError('façade refaite depuis la photo')
    de, sc, acc = cale(r, f, G_['OU'].get(c)); sur = acc is None or acc > .28; r = deplace(r, f, de, sc) if acc is not None and acc > .34 else r; r, ni = intrus_restants(r, f); r = resegmente(r, f); st['intrus effacés'] += ni; st['façades mal calées'] += int(not sur); st['façades recalées'] += int(acc is not None and acc > .34 and abs(de) > .25); T_ = [t for t in r['textes'] if t[5] > .5]; ac = acc is not None and acc > .34; r = relire(r, f, [(l['u0'], l['u1'], l['nom']) for l in fa['lots'] if l['t'] == 'boutique' and l.get('nom') and not l.get('ang') and l.get('etat') != 'vide' and accord(l['nom'], T_)[0] < .74], G_.get('DENS'), de if ac else 0., sc if ac else 1.) if (sur or acc > .1) and G_.get('DENS') else r; lots, lus = place(fa['lots'], r, f, fa['L']); prouve = not sur and acc > .1 and any(l.get('_lu', 0) >= .8 for l in lots); sur = sur or prouve; st['façades mal calées'] -= int(prouve); x, g = neutre(r, f, te, None if k is None else np.array(k)); x = bouche_trous(x, r); net0 = r['net']; r['net'] = srgb(x); V_ = Vitres(dict(r, net=net0), f); pp = r['ppm']; L = fa['L']; s = max(f['s']); quand = q.get('quand'); mu = mur_vrai(dict(r, net=net0), f); portes = [(l['u0'], l['u1']) for l in lots if l['t'] in ('porte', 'cochere')]; seg = segs(r); gr = cv2.cvtColor(r['net'], cv2.COLOR_BGR2GRAY).astype(np.float32); px = lambda u: int(np.clip((u + .4) * pp, 0, net0.shape[1])); py = lambda y: int(np.clip((r['y1'] - y) * pp, 0, net0.shape[0])); T = []
    dt = lambda u0, u1: int(np.median(z[z > 0])) if quand is not None and (z := quand[int((u0 + .4) * 4):int((u1 + .4) * 4) + 1]).size and (z > 0).any() else int(min(v['t'] for v in q['vues']))
    for l in lots:
        lu = l.pop('_lu', None); tx = l.pop('_txt', None); mes = l.pop('_mes', None); d = dt(l['u0'], l['u1'])
        if lu: l['lu'] = lu; l['conf'] = 2
        cou = r['vu'][py(s + 3.6):py(s + .9), px(l['u0']):px(l['u1'])]; cov = float(cou.mean()) if cou.size else 0; bas = r['vu'][py(s + .9):py(s + .05), px(l['u0']):px(l['u1'])]; ok = bool(mes) and cov > .86 and sur
        if l['t'] == 'boutique' and mes:
            m = mesure(r, f, l, portes) if cov > .5 else None; dv = {}
            if m:
                st['mesurées'] += 1; dv = {k_: [int(round(float(v))) for v in m[k_][::-1]] for k_ in ('fond', 'let', 'coffre', 'menuiserie', 'soub') if m.get(k_) is not None}
                if 'bandeau' in m: dv['bandeau'] = [r2(v) for v in m['bandeau']]; l['_b'] = m['_txt']
                l['dv'] = dict(bandeau=m.get('bandeau'), _fond=None); G, P = vitrages(V_, l); dv['glaces'] = [[r2(v) for v in p] for p in G]; dv['portes'] = [[r2(v) for v in p] for p in P]; l['dv'] = dv
            txt = l.pop('_b', None); autre = txt and not lu and len(nu(txt).replace(' ', '')) >= 5
            if autre: l['autre'] = txt[:60]
            # la vitrine photographiée est-elle bien celle du commerce ? nom lu ; ou photo récente sans autre enseigne lisible
            if l.get('nom') and not l.get('ang') and l.get('etat') != 'vide': bon = bool(lu)            # nom du registre lu sur l'enseigne : sinon, dans le doute, le dessin de BOUTIQUES (un tirage de 24 l'a montré : les erreurs étaient toutes là)
            else: bon = d > RECENT and any(o.get('_lu') or o.get('lu') for o in lots)                      # local vide, seconde vitrine ou commerce inconnu : photo récente, sur une façade dont une autre enseigne prouve le calage
            if not bon and d < RECENT:
                for k_ in ('fond', 'let', 'coffre', 'menuiserie', 'soub'): dv.pop(k_, None)              # vieille photo sans preuve : ses couleurs sont peut-être celles du commerce d'avant
            if lu and tx and (tx[0] < .04 or tx[1] > L - .04 or min(tx[1], l['u1'] + .12) - max(tx[0], l['u0'] - .12) < .88 * (tx[1] - tx[0])): bon = False; st['refusées : enseigne coupée'] += 1
            v_ = seg[py(s + 3.4):py(s + 1.), px(l['u0']):px(l['u1'])]
            if v_.size and np.isin(v_, (0, 1)).mean() > .16: bon = False; st['refusées : la rue derrière'] += 1       # au bout de la façade, on voit la rue ou le ciel : le mur n'est pas là
            ok = ok and bon and bool(m); st['boutiques'] += 1; st['refusées : autre enseigne'] += int(not bon and bool(autre)); st['refusées : photo ancienne sans enseigne lue'] += int(not bon and not autre)
            if ok and bon and not dv.get('glaces') and not dv.get('portes') and l['u1'] - l['u0'] > 2.2: ok = False; st['refusées : vitrage introuvable'] += 1
        if l['t'] in ('porte', 'cochere') and mes and cov > .5: l['dv'] = dict(pleines=[vantaux(r, f, l)])
        z = gr[py(s + 3.6):py(s + .3), px(l['u0']):px(l['u1'])]
        if ok and z.size: n = nettete(cv2.resize(z, None, fx=PXM / pp, fy=PXM / pp, interpolation=cv2.INTER_AREA)); ok = n > 5.5; st['refusées : floue'] += int(not ok and l['t'] == 'boutique')
        if l['t'] == 'boutique' and ok: st['livrées'] += 1
        T.append([l['u0'], l['u1'], ok, l])
    # morceaux : les lots acceptés et les murs entre eux, coupés au milieu des murs
    T.sort(key=lambda t: t[0]); B = [0.] + [(a[1] + b[0]) / 2 if b[0] > a[1] else a[1] for a, b in zip(T[:-1], T[1:])] + [L]; M = []
    if not T: T, B = [[0, L, True, {}]], [0., L]
    for i, t in enumerate(T):
        u0, u1 = B[i], B[i + 1]
        if t[2] and u1 - u0 > .3:
            if M and abs(M[-1][1] - u0) < .02 and u1 - M[-1][0] < (PAGE - 2 * MARGE - 8) / PXM: M[-1][1] = u1
            else: M.append([u0, u1])
    if not st['livrées']: M = []                                  # aucune enseigne ne prouve le calage : on ne livre rien de cette façade
    haut = max([fa.get('y') or s + 3.6, s + 3.0] + [l['dv']['bandeau'][3] + .12 for l in lots if (l.get('dv') or {}).get('bandeau')]); y1 = min(haut + .1, s + 5.9, r['y1'] - .05); y0 = min(f['s']) - .15; P = []; trous = [g_ for l in lots for g_ in (l.get('dv') or {}).get('glaces', []) + (l.get('dv') or {}).get('portes', [])]
    for u0, u1 in M:
        w, h = max(8, int(round((u1 - u0) * PXM / 8)) * 8), max(8, int(round((y1 - y0) * PXM / 8)) * 8); vv = r['vu'][py(y1):py(y0), px(u0):px(u1)]
        if u1 - u0 < 1.1 or vv.mean() < .8: continue
        A = np.float32([[pp * (u1 - u0) / w, 0, (u0 + .4) * pp], [0, pp * (y1 - y0) / h, (r['y1'] - y1) * pp]]); z = cv2.warpAffine(cv2.GaussianBlur(r['net'], (0, 0), max(.01, .45 * pp / PXM)) if pp > PXM * 1.15 else r['net'], A, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE); al = np.full((h, w), 255, np.uint8)
        for g_ in trous:
            a, b = int(round((g_[0] - u0) / (u1 - u0) * w)), int(round((g_[1] - u0) / (u1 - u0) * w)); c0, c1 = int(round((y1 - g_[3]) / (y1 - y0) * h)), int(round((y1 - g_[2]) / (y1 - y0) * h)); a, b, c0, c1 = max(a, 0), min(b, w), max(c0, 0), min(c1, h)
            if b > a and c1 > c0: al[c0:c1, a:b] = 0; e = z[c0:c1, a:b]; z[c0:c1, a:b] = (cv2.resize(cv2.resize(e, (max(1, (b - a) // 16), max(1, (c1 - c0) // 16)), interpolation=cv2.INTER_AREA), (b - a, c1 - c0), interpolation=cv2.INTER_LINEAR) * .55).astype(np.uint8)      # sous le trou : la couleur moyenne, assombrie, pour les vues lointaines ; plus aucun visage ni affiche
        P.append((np.dstack([z, al]), r2(u0), r2(u1), r2(y0), r2(y1)))
    return c, lots, lus, P, None if g is None else g.tolist(), mu, dict(st), q['date']
def _facade_sure(t):
    """une façade qui échoue ne fait pas échouer le secteur : elle garde le dessin de BOUTIQUES"""
    try: return _facade(t)
    except Exception as e: import traceback; return t[0], None, f"{type(e).__name__} : {e} | {traceback.format_exc().strip().splitlines()[-3].strip()[:160]}"
def _expo_sure(c):
    try: return _expo(c)
    except Exception: return c, None
def range_pages(P):
    """P : [(clé, image RGBA, bornes)] dans l'ordre des rues -> pages et places ; les façades voisines sont dans la même page"""
    pages, ou = [], {}; x = y = h = 0
    for i, (c, z, b) in enumerate(P):
        H, W = z.shape[:2]
        if x + W + 2 * MARGE > PAGE: x, y, h = 0, y + h, 0
        if not pages or y + H + 2 * MARGE > PAGE: pages.append(np.zeros((PAGE, PAGE, 4), np.uint8)); pages[-1][..., 3] = 255; x = y = h = 0
        q = cv2.copyMakeBorder(z, MARGE, MARGE, MARGE, MARGE, cv2.BORDER_REPLICATE); q[:MARGE, :, 3] = q[-MARGE:, :, 3] = 255; pages[-1][y:y + H + 2 * MARGE, x:x + W + 2 * MARGE] = q; ou[i] = (len(pages) - 1, x + MARGE, y + MARGE, W, H); x += W + 2 * MARGE; h = max(h, H + 2 * MARGE)
    return pages, ou
def webp(z, q):
    """WebP qui garde la couleur sous les trous"""
    from PIL import Image
    b = io.BytesIO(); Image.fromarray(cv2.cvtColor(z, cv2.COLOR_BGRA2RGBA) if z.shape[2] == 4 else cv2.cvtColor(z, cv2.COLOR_BGR2RGB)).save(b, 'WEBP', quality=q, method=5, exact=True, alpha_quality=60); return b.getvalue()
def densites(I, J):
    p = f'{EQ}poses/a_{I}_{J}.pkl'; return {i: d['dens'] for i, d in pickle.load(open(p, 'rb')).items()} if os.path.exists(p) else {}
def habille(I, J, im, TE, OU=None, rues=None, dit=print):
    from ensemble import carte
    t0 = time.time(); X = photos(I, J); F = {f"{b['id']}/{f['k']}": f for b in fiche(I, J) for f in b['fa']}; L = {f"{b}/{fa['k']}": fa for b, l in im.items() for fa in l}; K = [c for c in X if c in F and c in L and abs(F[c]['L'] - L[c]['L']) < .3 and (not rues or F[c]['rue'] in rues)]; G_.update(X=X, F=F, TE=TE, OU=OU or {}, DENS=densites(I, J)); E = dict(carte(_expo_sure, K, 4)); bon = [c for c in K if E[c] is not None]; mil = lambda c: (F[c]['o'][0] + F[c]['d'][0] * F[c]['L'] / 2, F[c]['o'][1] + F[c]['d'][1] * F[c]['L'] / 2); t = cKDTree([mil(c) for c in bon]) if bon else None; T = []
    for c in K:                                                   # façade sans mur nu (tout en coffre) : l'exposition de celles qui ont été prises en même temps à côté
        k = None
        if E[c] is None and t is not None:
            v = [bon[i] for i in t.query(mil(c), k=min(8, len(bon)))[1].ravel()] if len(bon) > 1 else bon; ids = {q['id'] for q in X[c]['vues']}; w = [o for o in v if ids & {q['id'] for q in X[o]['vues']}] or v[:4]; k = np.median([E[o] for o in w], 0).tolist()
        T.append((c, L[c], k))
    R_ = carte(_facade_sure, T, 2); [dit('   échec', q[0], q[2], flush=True) for q in [q for q in R_ if q[1] is None][:12]]; rates = sum(q[1] is None for q in R_); R_ = [q for q in R_ if q[1] is not None]; n = collections.Counter(); murs = {}; A = []; n['échecs'] = rates
    for c, lots, lus, P, g, mu, st, date in R_:
        fa = L[c]; fa['lots'] = lots; fa['ph'] = time.strftime('%Y-%m', time.gmtime(date)); n.update(st); n['façades'] += 1; n['noms lus'] += lus; murs[c] = mu; f = F[c]; ax = np.array([math.cos(a := math.atan2(f['d'][1], f['d'][0]) * 2), math.sin(a)]); u = np.array([f['d'][0], f['d'][1]]) * (1 if (f['d'][0], f['d'][1]) > (0, 0) else -1); m = mil(c); A += [((f['rue'] or '~', round((m[0] * u[0] + m[1] * u[1]) / 18)), c, z, b) for z, *b in P]
    A.sort(key=lambda t: (t[0], t[1])); pages, ou = range_pages([(c, z, b) for _, c, z, b in A]); out = {}
    for i, (_, c, z, b) in enumerate(A): p, x, y, w, h = ou[i]; L[c].setdefault('photo', []).append(dict(p=p, x=x, y=y, l=w, h=h, u0=b[0], u1=b[1], y0=b[2], y1=b[3]))
    for p, z in enumerate(pages): out[f'r_{I}_{J}_{p}.webp'] = webp(z, QP); out[f'b_{I}_{J}_{p}.webp'] = webp(cv2.resize(z[..., :3], (PAGE // 4, PAGE // 4), interpolation=cv2.INTER_AREA), 60)
    dit('  photos', (I, J), dict(n), len(pages), 'pages,', round(sum(map(len, out.values())) / 1e6, 2), 'Mo', round(time.time() - t0), 's', flush=True); return out, murs, dict(n)
def lots_du_jeu(I, J):
    """les lots du secteur tels que publie.py les prépare, et la teinte des murs"""
    import tuiles as tu; from corrige_tuiles import corrige
    T = tu.lit(f'{tu.FAC}s_{I}_{J}.pk')[0]; corrige(T, I, J); im = {}
    for t in T.values():
        for b in t['im']:
            for k, fa in enumerate(b['f']):
                if fa.get('rd'): im.setdefault(b['id'], []).append(dict(o=fa['o'], L=fa['L'], y=fa['rd']['y'], lots=fa['rd']['lots'], k=k))
    return im, {b['id']: b.get('te') for t in T.values() for b in t['im']}, {f"{b['id']}/{k}": [o[:5] for o in fa.get('ou', []) if o[2] < max(fa['s']) + 9] for t in T.values() for b in t['im'] for k, fa in enumerate(b['f']) if fa.get('rd') and fa.get('s') and not fa.get('syn')}
if __name__ == '__main__':
    a = sys.argv[1:]; I, J = map(int, a[1].split(',')); im, TE, OU = lots_du_jeu(I, J); E, murs, n = habille(I, J, im, TE, OU, [a[3]] if len(a) > 3 else None); [open(a[2] + '/' + k, 'wb').write(v) for k, v in E.items()]; json.dump(im, open(a[2] + '/im.json', 'w'), ensure_ascii=False)
