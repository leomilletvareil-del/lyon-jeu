"""Quel commerce sur quelle façade, et où le long du mur : position d'OpenStreetMap, adresse du registre, numéros de rue, seuils relevés à 10 cm, dans l'ordre du trottoir.
  python3 tools/devantures/rattache.py I,J …          -> /home/claude/raw/eq_devantures/aff/s_I_J.json
{ facades: { 'id/k': [{ id (OpenStreetMap ou siret), u (centre), a, b (étendue probable), porte: [u0, u1] ou absent }, …] }, hors: [{ id, raison }] }"""
import collections, sys
from registre import *
from facades import *
PORTE = .75                                                       # demi-largeur d'une porte d'allée
LARG = collections.defaultdict(lambda: 5.2, {k: v for v, s in {14: 'supermarket department_store car cinema', 11: 'fitness', 9: 'furniture bank hotel post_office sports variety_store doityourself', 7.5: 'restaurant pub nightclub pharmacy books bicycle convenience frozen_food toys', 6.5: 'bar cafe clothes shoes perfumery cosmetics interior_decoration houseware kitchen electronics bakery', 4.6: 'hairdresser beauty optician jewelry tobacco newsagent florist e-cigarette mobile_phone tattoo massage laundry dry_cleaning', 4.0: 'locksmith shoe_repair artisan:shoemaker watches gold_buyer tea coffee chocolate kiosk bureau_de_change artisan:tailor'}.items() for k in s.split()})
def adresses_batiment(b):
    """« 11, 15 Rue X;26 Rue Y » -> [({(11, ''), (15, '')}, clé de rue)]"""
    out = []
    for p in (b['adr'] or '').split(';'):
        m = re.match(r'^\s*((?:\d+\s*(?:bis|ter|quater|[A-H](?=[\s,]))?\s*(?:[,\-/]\s*)?)+)\s*(.*)$', p, re.I); out.append(({cle_num(v) for v in re.split(r'[,/]', m[1]) if cle_num(v)} if m else set(), cle_rue(m[2] if m else p)))
    return out
@functools.lru_cache(maxsize=4000)
def _cr(s): return cle_rue(s)
def portes_sures(f):
    """portes d'allée dont la place est connue : [(centre, demi-largeur, numéro, preuve)], et numéros dont on ne sait pas où est la porte.
    Mesuré : le point « numéro de rue » de la Métropole est au MILIEU de la façade trois fois sur quatre, pas au droit de la porte ; il ne vaut que confirmé par un seuil, une entrée relevée, ou s'il n'est pas au milieu."""
    S = [q for q in f['seuils'] if .7 < q[1] < 4.4]; E = [u for u, t in f['portes'] if t not in ('shop', 'exit', 'emergency', 'garage', 'service')]; P, libres, pris = [], [], set()
    for u, num in f['nums']:
        e = min(E, key=lambda e: abs(e - u), default=None); milieu = abs(u / f['L'] - .5) < .12
        if e is not None and abs(e - u) < (f['L'] / 2 if milieu else 3) and e not in pris: q = min(S, key=lambda q: abs(q[0] - e), default=None); q = q if q and abs(q[0] - e) < 1.2 else None; P.append((q[0] if q else e, max(.55, q[1] / 2) if q else PORTE, num, 'entree')); pris.add(e); continue
        q = min(S, key=lambda q: abs(q[0] - u), default=None)
        if q is not None and abs(q[0] - u) < (.6 if milieu else 1.4) and q[0] not in pris: P.append((q[0], max(.55, q[1] / 2), num, 'seuil')); pris.add(q[0])
        elif not milieu: P.append((u, PORTE, num, 'numero'))
        else: libres.append(num)
    return sorted(P), libres
def troncons(f):
    """bouts de rez-de-chaussée entre portes d'allée connues : [(u0, u1)] ; et ces portes"""
    P, f['libres'] = portes_sures(f); T, c = [], 0.
    for u, h, *_ in P:
        if u - h - c > .9: T.append((c, u - h))
        c = max(c, u + h)
    if f['L'] - c > .9 or not T: T.append((min(c, f['L'] - .5) if c < f['L'] - .5 else 0., f['L']))
    return T, [(p[0], p[1]) for p in P]
def adresses(r):
    A = []
    if r.get('adr') and r['adr'][1]: A.append((cle_num(r['adr'][0]), _cr(r['adr'][1])))
    if r.get('rue'): A.append((cle_num(r['num']), _cr(r['rue'])))
    return A
def cout_adresse(A, f, b):
    """0 = c'est bien cette façade ; 2 = autre rue"""
    if not A: return 0.
    best = 9.
    for num, k in A:
        s = meme_rue(k, f['kr']); B = [n for n, q in b['ka'] if meme_rue(k, q) > .7]
        if s > .7:
            ici = f['kn']; tous = ici | set().union(*B) if B else ici
            if num is None: c = 0.
            elif num in ici: c = -.4
            elif num in tous: c = -.1
            elif tous: c = min(1.8, .22 * min(abs(num[0] - n[0]) for n in tous)) + (.5 if min(abs(num[0] - n[0]) for n in tous) % 2 else 0)
            else: c = .5
        elif B and (num is None or any(num in n for n in B)): c = .7      # l'autre rue du même immeuble
        elif B: c = 1.2
        else: c = 2.1
        best = min(best, c)
    return best
def prepare_zone(I, J, marge=80):
    Z = zone(I, J, marge); F = []
    for b, ici in Z:
        b['ka'] = adresses_batiment(b)
        for f in b['fa']:
            f = dict(f, b=b['id'], bat=b, ici=ici); f['kr'] = _cr(f['rue']); f['kn'] = {cle_num(n) for _, n in f['nums'] if cle_num(n)}; f['T'], f['P'] = troncons(f); F.append(f)
    return Z, F
@functools.lru_cache(maxsize=1)
def couverts():
    """passages couverts nommés (Argue, Ménestrier…) et kiosques d'OpenStreetMap"""
    try: P = [q for q in lis('passages') if q['nom'] and (q['tunnel'] or q['couvert'] in ('yes', 'arcade') or q['dedans'] == 'yes') and q['genre'] in ('footway', 'pedestrian', 'corridor', 'steps') and not re.search(r'raboule|Metro|Métro| - ', q['nom'])]; K = lis('kiosques')
    except OSError: return [], [], None, None
    G = [q['ge'] for q in P]; return P, K, shapely.STRtree(G), shapely.STRtree([q['ge'].buffer(1.5) for q in K])
def rattache(I, J, R, detail=False):
    """R = commerces à placer (déjà triés : ni étage, ni galerie). -> (placés {(immeuble, k): [...]}, hors [...])"""
    Z, F = prepare_zone(I, J)
    if not F: return {}, []
    C = chaines(F); place = {}                                  # rang de façade -> (chaîne, abscisse de départ)
    for c, L in enumerate(C):
        s = 0.
        for i in L: place[i] = (c, s); s += F[i]['L']
    A = np.array([f['o'] for f in F]); D = np.array([f['d'] for f in F]); N = np.array([f['n'] for f in F]); Lg = np.array([f['L'] for f in F]); emp = shapely.STRtree([b['emp'] for b, _ in Z]); bid = [b['id'] for b, _ in Z]
    x0, z0 = TX0 + I * COTE, TZ0 + J * COTE; hors, par = [], collections.defaultdict(list); sortie_cour = collections.defaultdict(list)
    def couts(r, S=None):
        """coût de chaque façade proche pour ce commerce : [(coût, rang, u non borné)]"""
        P = np.array([r['x'], r['z']]); E = P - A; u = (E * D).sum(1); w = (E * N).sum(1); du = np.maximum(0, np.maximum(-u, u - Lg)); d = np.hypot(du, w); out = []
        for i in (np.nonzero(d < (30 if r['ad'] else 20))[0] if S is None else S):
            f = F[i]; 
            if r['aire'] is not None and S is None:              # commerce dessiné en surface : la façade doit longer son contour
                q = r['aire'].boundary.distance(shapely.Point(*(A[i] + D[i] * min(max(u[i], .3), Lg[i] - .3)))); base = .5 * q + .2 * du[i]
            elif f['b'] in r['chez']: base = min(3.5, .40 * max(0, abs(-w[i] - 2.5) - 1.)) + .35 * max(0, 1.5 - min(u[i], Lg[i] - u[i])) * (Lg[i] > 3 and du[i] < 1.5)      # mesuré : le point est posé 2,5 m derrière sa vitrine (1,1 à 4,6 m neuf fois sur dix)
            elif not r['chez']: base = .26 * abs(w[i]) + (.8 if w[i] < -1 else 0)
            else: base = 1.6 + .22 * abs(w[i])
            out.append((base + cout_adresse(r['ad'], f, f['bat']), i, float(u[i]), float(du[i])))
        return out
    flous = [r for r in R if r.get('flou')]; R = [r for r in R if not r.get('flou')]
    for r in R:
        r = dict(r); r['ad'] = adresses(r); r['aire'] = r.get('aire'); r['chez'] = {bid[i] for i in emp.query(shapely.Point(r['x'], r['z']), predicate='within')}
        P_, K_, aP, aK = couverts(); pt = shapely.Point(r['x'], r['z']); dit = lambda raison, **o: hors.append(dict(id=r['id'], raison=raison, x=r['x'], z=r['z'], **o))
        if aK is not None and (r['cat'] == 'kiosk' and not r['chez'] or r.get('bati') == 'kiosk' or len(aK.query(pt, predicate='within'))): dit('kiosque'); continue
        if aP is not None:                                     # adresse dans un passage couvert, ou au bord d'un passage couvert et loin de la rue
            g = [P_[i] for i in aP.query(pt.buffer(8), predicate='intersects')]; g = next((q['nom'] for q in g if any(meme_rue(k, _cr(q['nom'])) > .7 for _, k in r['ad']) or not r['ad']), None)
            if g and (r['ad'] or min((-(P[0] - f['o'][0]) * f['n'][0] - (P[1] - f['o'][1]) * f['n'][1] for P in [(r['x'], r['z'])] for f in F if f['b'] in r['chez']), key=abs, default=99) > 7): dit('galerie', galerie=g); continue
        if not r['chez'] and r['aire'] is None:
            v = min((Z[i][0]['emp'].distance(pt) for i in emp.query(pt.buffer(12))), default=99)
            if v > 4.5: dit('immeuble absent de la maquette' if v < 60 and r['cat'] not in ('marketplace',) else 'dehors'); continue
        K = couts(r)
        if r['chez'] and r['aire'] is None and LARG[r['cat']] < 12 and K:
            E_ = [(max(0, -((r['x'] - F[i]['o'][0]) * F[i]['n'][0] + (r['z'] - F[i]['o'][1]) * F[i]['n'][1])), i, u) for _, i, u, du in K if F[i]['b'] in r['chez'] and du < 3 and F[i]['L'] > 1.5]
            if E_ and min(E_)[0] > 12: _, i, u = min(E_); dit('cour', cle=f"{F[i]['b']}/{F[i]['k']}"); sortie_cour[F[i]['b'], F[i]['k']].append(dict(id=r['id'], u=round(min(max(u, .4), F[i]['L'] - .4), 2), rang=5)); continue
        if not K: hors.append(dict(id=r['id'], raison='aucune façade sur rue à moins de 20 m', x=r['x'], z=r['z'])); continue
        r['K'] = K; c, i, u, du = min(K, key=lambda t: t[0] + .45 * t[3]); r['c0'] = c + .45 * du
        if r['c0'] > 7: hors.append(dict(id=r['id'], raison='trop loin de toute façade', x=r['x'], z=r['z'])); continue
        par[place[i][0]].append((place[i][1] + min(max(u, 0), F[i]['L']), r, i))
    sortie = sortie_cour
    for c, Q in par.items():
        L = C[c]; Q.sort(key=lambda t: t[0]); T = [(i, k, a, b) for i in L for k, (a, b) in enumerate(F[i]['T'])]; T = [t for t in T if t[3] - t[2] > 1.2] or T; nt = len(T)
        gros = [q for q in Q if q[1]['rang'] < 3]; petits = [q for q in Q if q[1]['rang'] == 3]; n = len(gros); INF = 1e9; M = np.full((n, nt), INF)
        for j, (_, r, i0) in enumerate(gros):
            q = {i: (co, u) for co, i, u, du in r['K']}
            for t, (i, k, a, b) in enumerate(T):
                if i in q: co, u = q[i]; M[j, t] = co + .42 * max(0, a - u, u - b)
        cap = [max(1, int((b - a + .5 - (1.3 if F[i]['libres'] and b - a > 3.5 else 0)) // 1.9)) for i, k, a, b in T]; etats = {(-1, 0): 0.}; hist = []      # état : (dernier tronçon servi, combien de commerces dedans)
        serre = lambda t, k: .55 * k * max(0, 3.0 - (T[t][3] - T[t][2]) / k) if k else 0.
        for j in range(n):
            neuf, qui = {}, {}; tri = sorted(etats.items()); m, de, p = INF, None, 0
            def essaie(e, v, d, pris_):
                if v < neuf.get(e, INF): neuf[e] = v; qui[e] = (d, pris_)
            for t in range(nt):
                while p < len(tri) and tri[p][0][0] < t:
                    if tri[p][1] < m: m, de = tri[p][1], tri[p][0]
                    p += 1
                if M[j, t] < INF:
                    if m < INF: essaie((t, 1), m + M[j, t] + serre(t, 1), de, t)
                    for k in range(1, cap[t]):
                        if (t, k) in etats: essaie((t, k + 1), etats[t, k] + M[j, t] + serre(t, k + 1) - serre(t, k), (t, k), t)
            for e, v in etats.items(): essaie(e, v + 7.5, e, None)      # impossible à loger dans l'ordre : mis de côté, la suite continue
            etats = neuf; hist.append(qui)
        if n:
            e = min(etats, key=etats.get); choix = [None] * n
            for j in range(n - 1, -1, -1): e, choix[j] = hist[j][e]
            G = collections.defaultdict(list)
            for j, t in enumerate(choix):
                if t is None: hors.append(dict(id=gros[j][1]['id'], raison='façade pleine : plus de commerces que de largeur', x=gros[j][1]['x'], z=gros[j][1]['z'])); continue
                G[t].append(gros[j][1])
            for t, L_ in G.items():
                i, k, a, b = T[t]; f = F[i]; U = {r['id']: next(u for co, q, u, du in r['K'] if q == i) for r in L_}; L_.sort(key=lambda r: U[r['id']]); place_dans(f, a, b, L_, U, sortie[f['b'], f['k']])
        for _, r, i in petits: f = F[i]; u = next(u for co, q, u, du in r['K'] if q == i); sortie[f['b'], f['k']].append(dict(id=r['id'], u=round(min(max(u, .4), f['L'] - .4), 2), rang=3))
    for r in flous:                                            # établissements du registre : l'adresse est sûre, la place le long du mur ne l'est pas
        A_ = adresses(r); best = None
        for i, f in enumerate(F):
            if f['L'] < 2.2 or math.hypot(f['o'][0] + f['d'][0] * f['L'] / 2 - r['x'], f['o'][1] + f['d'][1] * f['L'] / 2 - r['z']) > 45: continue
            c = cout_adresse(A_, f, f['bat']) + (0 if A_[0][0] in f['kn'] else .4) - .02 * min(f['L'], 20)
            if c < .45 and (best is None or c < best[0]): best = (c, f)
        if best: f = best[1]; sortie[f['b'], f['k']].append(dict(id=r['id'], u=round(f['L'] / 2, 2), rang=r['rang'], flou=1))
        else: hors.append(dict(id=r['id'], raison='adresse du registre sans façade', x=r['x'], z=r['z']))
    # commerces d'angle : une vitrine aussi sur l'autre rue, si la place est libre (compose.py décide)
    ou = {o['id']: (cle, o) for cle, v in sortie.items() for o in v if o['rang'] < 3 and not o.get('flou')}; rg = {(f['b'], f['k']): i for i, f in enumerate(F)}; suite = {}
    for L in C:
        for a, b in zip(L, L[1:]): suite.setdefault(a, []).append((b, 1)); suite.setdefault(b, []).append((a, -1))
        if len(L) > 2 and math.hypot(fin(F[L[-1]])[0] - F[L[0]]['o'][0], fin(F[L[-1]])[1] - F[L[0]]['o'][1]) < 1.7: suite.setdefault(L[-1], []).append((L[0], 1)); suite.setdefault(L[0], []).append((L[-1], -1))
    for r in R:
        if r['id'] not in ou or r.get('aire') is not None: continue
        (b_, k_), o = ou[r['id']]; i = rg[b_, k_]
        for j, sens in suite.get(i, []):
            g = F[j]; f = F[i]
            if f['d'][0] * g['d'][0] + f['d'][1] * g['d'][1] > .8 or g['L'] < 2 or g['b'] != f['b']: continue
            dx, dz = r['x'] - g['o'][0], r['z'] - g['o'][1]; u = dx * g['d'][0] + dz * g['d'][1]; w = -(dx * g['n'][0] + dz * g['n'][1]); bord = u if sens > 0 else g['L'] - u; ici = f['L'] - o['uo'] if sens > 0 else o['uo']
            if not (.3 < w < 5.5 and -1 < bord < 6 and ici < 6): continue
            if any((q['uo'] > o['uo'] if sens > 0 else q['uo'] < o['uo']) for q in sortie[b_, k_] if q['id'] != r['id'] and q['rang'] < 3 and not q.get('flou')): continue
            l = min(g['L'], LARG[r['cat']]); a, b = (0., l) if sens > 0 else (g['L'] - l, g['L']); sortie[g['b'], g['k']].append(dict(id=r['id'], u=round(min(max(u, a + 1), b - 1), 2), a=round(a, 2), b=round(b, 2), rang=2, angle=1, uo=round(min(max(u, 0), g['L']), 2)))
    return sortie, hors
def place_dans(f, a, b, L_, U, out):
    """commerces d'un même bout de façade : chacun sa porte (seuil relevé) si possible, dans l'ordre, sans se marcher dessus"""
    n = len(L_); S = [q for q in f['seuils'] if a - .3 < q[0] < b + .3 and all(abs(q[0] - p) > h + .25 for p, h in f['P']) and .6 < q[1] < 4.5]; m = len(S); us = [min(max(U[r['id']], a + .3), b - .3) for r in L_]; por = [None] * n
    if m:                                                      # appariement dans l'ordre, au plus près
        V = np.full((n + 1, m + 1), 1e9); V[0, :] = 0; B = {}
        for i in range(1, n + 1):
            V[i, 0] = V[i - 1, 0] + 4.; B[i, 0] = 'x'
            for j in range(1, m + 1): V[i, j], B[i, j] = min((V[i - 1, j - 1] + min(4.2, abs(us[i - 1] - S[j - 1][0])), 'p'), (V[i, j - 1], 'g'), (V[i - 1, j] + 4., 'x'))
        i, j = n, m
        while i > 0:
            k = B[i, j]
            if k == 'p': por[i - 1] = S[j - 1] if abs(us[i - 1] - S[j - 1][0]) < 4.2 else None; i -= 1; j -= 1
            elif k == 'g': j -= 1
            else: i -= 1
    c = [(.55 * u + .45 * p[0]) if p else u for u, p in zip(us, por)]
    for _ in range(30):                                        # écart minimal, sans changer l'ordre
        ok = True
        for i in range(n - 1):
            e = min(1.9, (b - a) / n) - (c[i + 1] - c[i])
            if e > .01: c[i] -= e / 2; c[i + 1] += e / 2; ok = False
        c[0] = max(c[0], a + .4); c[-1] = min(c[-1], b - .4)
        if ok: break
    bord = [a] + [max(c[i], min(c[i + 1], (c[i] * LARG[L_[i + 1]['cat']] + c[i + 1] * LARG[L_[i]['cat']]) / (LARG[L_[i]['cat']] + LARG[L_[i + 1]['cat']]) if por[i] is None or por[i + 1] is None else (por[i][0] + por[i][1] / 2 + por[i + 1][0] - por[i + 1][1] / 2) / 2)) for i in range(n - 1)] + [b]
    for i, r in enumerate(L_):
        w = 1.35 * LARG[r['cat']]; q0, q1 = max(bord[i], c[i] - w), min(bord[i + 1], c[i] + w); o = dict(id=r['id'], u=round(c[i], 2), a=round(q0, 2), b=round(q1, 2), rang=r['rang'], uo=round(U[r['id']], 2), c=round(r['c0'], 1))
        if por[i]: o['porte'] = [round(por[i][0] - por[i][1] / 2, 2), round(por[i][0] + por[i][1] / 2, 2)]
        out.append(o)
def a_placer(R):
    """les commerces de rue, avec leur maison et leur adresse ; les autres (étage, galerie, cour) sont comptés à part"""
    return [r for r in R if r.get('lieu', 'rue') == 'rue']
if __name__ == '__main__':
    import time
    D = pickle.load(open(EQ + 'registre.pkl', 'rb'))['commerces']; os.makedirs(EQ + 'aff', exist_ok=True)
    for q in sys.argv[1:]:
        t = time.time(); I, J = map(int, q.split(',')); x0, z0 = TX0 + I * COTE, TZ0 + J * COTE; L = [r for r in a_placer(D) if x0 - 110 < r['x'] < x0 + COTE + 110 and z0 - 110 < r['z'] < z0 + COTE + 110]; S, H = rattache(I, J, L)
        p = f'{EQ}aff/s_{I}_{J}.json'; json.dump(dict(facades={f'{b}/{k}': v for (b, k), v in S.items()}, hors=H), open(p + '.tmp', 'w'), ensure_ascii=False); os.replace(p + '.tmp', p); print((I, J), len(L), 'commerces dans la zone,', sum(len(v) for v in S.values()), 'rattachés,', len(H), 'hors', round(time.time() - t, 1), 's', flush=True)
