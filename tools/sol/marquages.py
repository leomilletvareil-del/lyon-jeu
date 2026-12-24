"""Peinture routière et décalques (plaques, avaloirs, rustines, feuilles…) -> eq_rues/marques.pkl
peinture : (points (n,2), uv en mètres (n,2), couleur 565) ; decalque : (4 points, 4 uv dans l'atlas, teinte 565). Écrit aussi eq_rues/places.pkl (stationnement)."""
import pickle, json, collections, zlib
from scipy.spatial import cKDTree
from surfaces_outils import *
from marquages_outils import Axe
O = osm(); D = pickle.load(open(EQ + 'chaussees.pkl', 'rb')); K = pickle.load(open(EQ + 'classes.pkl', 'rb')); voies = D['voies']
AT = json.load(open(ICI + '/atlas.json')); rng = np.random.default_rng(11)
P, Q, places = [], [], []
PT = [False]                                                              # vrai quand on dessine sur un pont
def c565(r, g=None, b=None): g = r if g is None else g; b = r if b is None else b; return (int(round(r * 31)) << 11) | (int(round(g * 63)) << 5) | int(round(b * 31))
BLANC, JAUNE, BLEU, VERT = c565(1), c565(1, .72, .08), c565(.16, .32, .72), c565(.35, .62, .36)
def rect(o, t, lo, la, c=BLANC):
    """rectangle centré en o, longueur lo selon t, largeur la"""
    t = np.asarray(t, float); n = np.array([-t[1], t[0]]); o = np.asarray(o, float); p = np.array([o - t * lo / 2 - n * la / 2, o + t * lo / 2 - n * la / 2, o + t * lo / 2 + n * la / 2, o - t * lo / 2 + n * la / 2]); P.append((p, p.copy(), c, PT[0]))
def dec(nom, o, t, lo, la, teinte=1.0, miroir=False):
    """décalque : haut de l'image vers t"""
    x, y, w, h = AT[nom]; t = np.asarray(t, float); n = np.array([-t[1], t[0]]) * (-1 if miroir else 1); o = np.asarray(o, float)
    p = np.array([o + t * lo / 2 - n * la / 2, o + t * lo / 2 + n * la / 2, o - t * lo / 2 + n * la / 2, o - t * lo / 2 - n * la / 2]); uv = np.array([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) / 2048
    Q.append((p, uv, c565(teinte) if np.isscalar(teinte) else teinte, PT[0]))
def ligne(A, s0, s1, d, la, trait=None, vide=0, c=BLANC):
    """ligne continue ou tiretée ; d : décalage ou fonction de s"""
    d_ = d if callable(d) else (lambda q: d); pas = trait + vide if trait else 3.0; lo = trait or 3.0; q = s0
    while q < s1 - .2:
        e = min(q + lo, s1); m = (q + e) / 2; (a, _), (b, _) = A(q, d_(q)), A(e, d_(e)); t = b - a; l = np.hypot(*t)
        if l > .05: rect((a + b) / 2, t / l, l, la, c)
        q += pas
# ---------- zones à éviter le long de chaque voie : passages et carrefours ----------
noeuds = collections.defaultdict(list)
for k, v in enumerate(voies):
    for i, q in enumerate(v['c']): noeuds[q].append((k, i))
evite = collections.defaultdict(list); trav = collections.defaultdict(list); carref = collections.defaultdict(list)
for t in D['traversees']:
    v = voies[t['voie']]; s = v['g'].project(Point(t['o'])); evite[t['voie']].append((s - 3.2, s + 3.2)); trav[t['voie']].append(s)
for k, v in enumerate(voies):
    for i, q in enumerate(v['c']):
        au = [(a, b) for a, b in noeuds[q] if a != k and voies[a]['t'] <= 6]
        if not au: continue
        bout = i in (0, len(v['c']) - 1)
        if len(au) == 1 and bout and au[0][1] in (0, len(voies[au[0][0]]['c']) - 1): continue           # simple coupure de tronçon
        w = max(max(voies[a]['w']['left'].max(), voies[a]['w']['right'].max()) for a, _ in au); s = v['s'][i]; evite[k].append((s - w - 1.5, s + w + 1.5)); carref[k].append((s, w))
def libres(k, s0, s1):
    r = [(s0, s1)]
    for a, b in evite[k]: r = [y for x0, x1 in r for y in ((x0, min(x1, a)), (max(x0, b), x1)) if y[1] - y[0] > .5]
    return r
# ---------- passages piétons ----------
feux = {g.coords[0][:2] for p, g, c in O if g.geom_type == 'Point' and p.get('highway') == 'traffic_signals'}
vus = []; tz = 0
for t in D['traversees']:
    p = t['p']; m = p.get('crossing:markings'); v = voies[t['voie']]; PT[0] = v['pont']
    if m in ('no', 'surface') or p.get('crossing') == 'unmarked' or (v['t'] == 7 and m != 'zebra'): continue
    if any(np.hypot(*(t['o'] - o)) < 3 for o in vus[-400:]): continue
    vus.append(t['o']); tt = t['t']; n = np.array([-tt[1], tt[0]]); s = v['g'].project(Point(t['o'])); A = Axe(v); wl, wr = A.w(s, 'left'), A.w(s, 'right')
    if len(t['bouts']) == 2: ax = t['bouts'][1] - t['bouts'][0]
    elif t['bouts']: ax = t['bouts'][0] - t['o']
    else: ax = n
    ax = ax / (np.hypot(*ax) or 1); ax = ax if ax @ n > 0 else -ax
    if ax @ n < .55: ax = n
    k = 1 / (ax @ n); lo = 4.0 if v['t'] <= 2 else 3.0 if v['t'] <= 4 else 2.5
    if m in ('dots', 'dots;zebra') and m == 'dots':
        for d in np.arange(-wl, wr, .55):
            for g in (-1, 1): rect(t['o'] + ax * d * k + tt * g * lo / 2, tt, .3, .3)
    else:
        q0 = -wl * k + .45; q1 = wr * k - .25; q = q0
        while q < q1: rect(t['o'] + ax * q, tt, lo, .5); q += 1.1 if v['t'] <= 3 else 1.0
    tz += 1
    # ligne d'effet des feux, en amont
    if p.get('crossing') == 'traffic_signals':
        for g, w in ((-1, wr), (1, wl)):
            if g == 1 and v['sens']: continue
            d0, d1 = ((-wl if v['sens'] else 0), wr) if g == -1 else (-wl, 0)
            for d in np.arange(d0 + .3, d1 - .2, 1.0): rect(t['o'] + tt * g * (lo / 2 + 1.3) + n * (d + .25), tt, .15, .5)
    # dalles podotactiles en haut du bateau
    for b in t['bouts']:
        u = b - t['o']; u = n * np.sign(u @ n); c = b + u * .75
        for d in (-1.5, -.9, -.3, .3, .9, 1.5):
            if v['t'] <= 5: dec('podotactile', c + tt * d, u, .6, .6, .92)
print('passages', tz)
# ---------- axes, voies, pistes, bus, stationnement ----------
def ch(p, *k): return next((p[a] for a in k if a in p), None)
for k, v in enumerate(voies):
    PT[0] = v['pont']
    if v['t'] > 6 or v['mat'] != 'asphalte': continue
    p, A, L = v['p'], Axe(v), v['s'][-1]; n = v['n']; g = {c: (lambda q, c=c: A.w(q, c) - A.pk(q, c) - (v['cy'][c] if c in v['cy'] else 0)) for c in ('left', 'right')}
    if L < 6: continue
    peint = p.get('lane_markings') != 'no' and v['t'] <= 5
    if peint and n >= 2:
        nb_ = nombre(p.get('lanes:backward')); nb_ = int(nb_) if nb_ else (0 if v['sens'] else n // 2)
        for a, b in libres(k, .5, L - .5):
            for i in range(1, n):
                d = lambda q, i=i: -g['left'](q) + (g['left'](q) + g['right'](q)) * i / n
                axe = not v['sens'] and i == nb_
                pres = any(abs(a - (s + w + 1.5)) < 1 or abs(b - (s - w - 1.5)) < 1 for s, w in carref[k])
                if axe and pres and b - a > 14: 
                    fin = min(12, (b - a) / 3); ligne(A, a, a + fin, d, .12); ligne(A, b - fin, b, d, .12); ligne(A, a + fin + 1.5, b - fin - 1, d, .12, 3.0, 4.5 if v['t'] > 2 else 10 / 1.8)
                else: ligne(A, a + .6, b, d, .12, 3.0 if v['t'] <= 3 else 1.5, 4.5)
    for c, sg in (('left', -1), ('right', 1)):
        bus = ch(p, f'busway:{c}') == 'lane' or (c == 'right' and p.get('bus:lanes', '').endswith('designated'))
        if v['cy'].get(c):                                                    # bande cyclable
            for a, b in libres(k, .5, L - .5):
                ligne(A, a, b, lambda q: sg * g[c](q), .16, 1.33 * 1.5, 1.33); s = a + 6
                while s < b - 3: o, t = A(s, sg * (g[c](s) + v['cy'][c] / 2)); u = t if (sg > 0 or v['sens'] and p.get('oneway:bicycle') != 'no') else -t; dec('velo', o, u, 1.3, 1.05); rect(o + u * 1.35 - np.array([-u[1], u[0]]) * .2, (u + np.array([-u[1], u[0]])) / 1.4142, .62, .1); rect(o + u * 1.35 + np.array([-u[1], u[0]]) * .2, (u - np.array([-u[1], u[0]])) / 1.4142, .62, .1); s += 32
        if bus and n >= 2:
            lw = lambda q: (g['left'](q) + g['right'](q)) / n
            for a, b in libres(k, .5, L - .5):
                ligne(A, a, b, lambda q: sg * (g[c](q) - lw(q)), .22, 3.0, 1.33); s = a + 8
                while s < b - 4: o, t = A(s, sg * (g[c](s) - lw(s) / 2)); dec('BUS', o, t, 2.6, 1.5); s += 38
        if c in v.get('pkw', {}):                                              # places
            f, ori, bas_ = v['pkw'][c]; st = v['st']; plein = f > f.max() * .9 if f.max() > 0 else np.zeros(len(f), bool); i = 0
            pas = {'parallel': 5.6, 'diagonal': 3.1, 'perpendicular': 2.5}.get(ori, 5.6); pr = float(f.max())
            while i < len(st):
                if not plein[i]: i += 1; continue
                j = i
                while j + 1 < len(st) and plein[j + 1]: j += 1
                for a, b in libres(k, st[i], st[j]):
                    m = int((b - a) / pas); 
                    if m < 1: continue
                    e = (b - a) / m; di = lambda q: sg * (A.w(q, c) - A.pk(q, c))
                    ligne(A, a, b, di, .1, 1.0, .8)
                    for q in range(m + 1):
                        o, t = A(a + q * e, sg * (A.w(a + q * e, c) - pr / 2)); u = np.array([-t[1], t[0]]) * sg
                        if ori == 'diagonal': u = (u * .8 + t * .6)
                        rect(o, u, pr * .96, .1)
                    for q in range(m):
                        s = a + (q + .5) * e; o, t = A(s, sg * (A.w(s, c) - pr / 2)); u = np.array([-t[1], t[0]]) * sg; dirv = t * (1 if sg > 0 or v['sens'] else -1)
                        if ori == 'perpendicular': dirv = u
                        elif ori == 'diagonal': dirv = u * .8 + t * .6
                        places.append((float(o[0]), float(o[1]), float(np.arctan2(dirv[0], dirv[1])), 'v'))
                        if ori != 'parallel' or rng.random() > .35: continue
                        dec('tache%d' % rng.integers(1, 4), o + rng.normal(0, .3, 2), t, 1.4, 1.2)
                i = j + 1
    # flèches de sélection
    tl = p.get('turn:lanes')
    if tl and v['sens'] and L > 12:
        T = tl.split('|'); m = len(T)
        for i, x in enumerate(T):
            y = [q for q in x.split(';') if q]; cl = 's' if any('through' in q for q in y) else ''; cl += 'g' if any('left' in q for q in y) else 'd' if any('right' in q for q in y) else ''
            if not cl: continue
            for s in (L - 9, L - 30):
                if s > 4: o, t = A(s, -g['left'](s) + (g['left'](s) + g['right'](s)) * (i + .5) / m); dec('fleche_' + cl, o, t, 4.0, 1.5)
# ---------- cédez-le-passage et stops ----------
for p, g_, c in O:
    if g_.geom_type != 'Point' or p.get('highway') not in ('give_way', 'stop'): continue
    q = noeuds.get(g_.coords[0][:2])
    if not q: continue
    k, i = q[0]; v = voies[k]; PT[0] = v['pont']; s = v['s'][i]; A = Axe(v); o, t = A(s); nn = np.array([-t[1], t[0]]); wl, wr = A.w(s, 'left'), A.w(s, 'right')
    av = p.get('direction') != 'backward' if p.get('direction') else (v['sens'] or s > v['s'][-1] / 2)
    d0, d1 = (-wl, wr) if v['sens'] else ((0, wr) if av else (-wl, 0))
    if p['highway'] == 'stop': rect(o + nn * (d0 + d1) / 2, nn, d1 - d0 - .2, .5)
    else:
        for d in np.arange(d0 + .3, d1 - .3, 1.0): rect(o + nn * (d + .25), nn, .5, .5 if v['t'] <= 3 else .25)
PT[0] = False
# ---------- places isolées : personnes handicapées, livraisons ----------
vt = shapely.STRtree([v['g'] for v in voies])
for p, g_, c in O:
    if p.get('amenity') != 'parking_space' or not dehors(p): continue
    ce = g_.centroid; 
    if not JEU.buffer(80).contains(ce) or (g_.geom_type == 'LineString'): continue
    k = int(vt.nearest(ce)); v = voies[k]; s = v['g'].project(ce); A = Axe(v); o, t = A(s); nn = np.array([-t[1], t[0]]); d = float((np.array([ce.x, ce.y]) - o) @ nn); typ = p.get('parking_space')
    if abs(d) > 14: continue
    if typ in ('disabled', 'delivery'):
        n_ = int(nombre(p.get('capacity'), 1) or 1); lo = 5.6 * (n_ if typ == 'delivery' else 1); c_ = JAUNE if typ == 'delivery' else BLANC; sg = 1 if d > 0 else -1; o = np.array([ce.x, ce.y]); la = 2.0 if typ == 'delivery' else 2.6
        # dans la chaussée : contre la bordure
        w = A.w(s, 'right' if sg > 0 else 'left')
        if abs(d) < w + 3: o = A(s)[0] + nn * sg * (w - la / 2)
        for e in (-1, 1): rect(o + t * e * lo / 2, nn, la, .12, c_); 
        rect(o - nn * sg * la / 2, t, lo, .12, c_)
        if typ == 'delivery':
            rect(o, (t * lo + nn * la) / np.hypot(lo, la), np.hypot(lo, la), .1, c_); rect(o, (t * lo - nn * la) / np.hypot(lo, la), np.hypot(lo, la), .1, c_); dec('LIVRAISON', o - nn * sg * (la / 2 + .5), -nn * sg, .55, 2.6, JAUNE)
        else: dec('fauteuil', o, -nn * sg, 1.3, 1.4)
        places.append((float(o[0]), float(o[1]), float(np.arctan2(t[0], t[1])), 'l' if typ == 'delivery' else 'h'))
# ---------- décalques d'usage ----------
def h(*a): return zlib.crc32(repr(a).encode()) / 2**32
nd = collections.Counter()
for k, v in enumerate(voies):
    PT[0] = v['pont']
    A = Axe(v); L = v['s'][-1]; w = float(np.median(v['w']['left'] + v['w']['right'])); s = 3 + 18 * h(k, 1)
    if v['t'] <= 6:
        while s < L - 2:                                                       # plaques d'égout dans l'axe des voies
            r = h(k, s, 2); o, t = A(s, (h(k, s) - .5) * w * .45); u = np.array([np.cos(r * 6.3), np.sin(r * 6.3)]); dec('plaque%d' % (1 + int(r * 3.99)), o, u, .82, .82, .75 + .2 * h(k, s, 3)); nd['plaque'] += 1
            if r > .93: o2, _ = A(s, (h(k, s, 9) - .5) * w * .6); dec('rustine%d' % (1 + int(r * 50) % 2), o2, t, 1.2 + 3.5 * h(k, s, 4), .9 + 1.4 * h(k, s, 5), .8 + .2 * r) if v['mat'] == 'asphalte' else None
            s += 18 + 30 * h(k, s, 6)
        s = 5 + 14 * h(k, 7)
        while s < L - 3 and v['mat'] == 'asphalte':                            # fissures bouchées, taches d'huile, tranchées réparées
            r = h(k, s, 8)
            if r < .42: o, t = A(s, (r - .2) * w * .8); dec('fissure%d' % (1 + int(r * 97) % 3), o, np.array([-t[1], t[0]]) if r < .24 else t, .5, 3.0 + 3 * h(k, s, 1), .9)
            elif r < .62: o, t = A(s, (r - .5) * w); dec('tache%d' % (1 + int(r * 97) % 3), o, t, 1.6, 1.3)
            elif r < .70: o, t = A(s, 0); dec('rustine%d' % (1 + int(r * 97) % 2), o, np.array([-t[1], t[0]]), w * .8, .7, .85)
            s += 12 + 20 * h(k, s, 3)
        for c, sg in (('left', -1), ('right', 1)):                              # avaloirs dans le caniveau
            s = 6 + 16 * h(k, c)
            while s < L - 3:
                o, t = A(s, sg * (A.w(s, c) - .27)); dec('avaloir', o, t, .62, .46, .8); nd['avaloir'] += 1; s += 24 + 18 * h(k, s, c)
PT[0] = False; ch_ = D['chaussee']; shapely.prepare(ch_)
arb = np.array([g_.coords[0][:2] for p, g_, c in O if p.get('natural') == 'tree' and g_.geom_type == 'Point']); arb = arb[(arb[:, 0] > X0) & (arb[:, 0] < X1) & (arb[:, 1] > Z0) & (arb[:, 1] < Z1)]
for x, z in arb:                                                               # feuilles au pied des arbres
    r = h(x, z)
    if r < .5: a = 6.28 * h(z, x); dec('feuilles%d' % (1 + int(r * 97) % 2), (x + 2 * (h(x, 1) - .5), z + 2 * (h(z, 1) - .5)), (np.cos(a), np.sin(a)), 4 + 3 * r, 4 + 3 * r, .62 + .25 * h(x, z, 5))
for c, m, g_ in K['classes']:                                                  # trottoirs : gommes, regards, tampons
    if c not in ('trottoir', 'pieton', 'place') or m in ('gore_rouge', 'gravier', 'herbe', 'terre'): continue
    for q in polys(g_):
        n = int(q.area / 120); x0, z0, x1, z1 = q.bounds
        if n < 1: continue
        r = np.random.default_rng(int(abs(x0 * 7 + z0 * 13)) + 1); pts = np.stack([r.uniform(x0, x1, n * 6), r.uniform(z0, z1, n * 6)], 1); q2 = q.buffer(-.6); shapely.prepare(q2); pts = pts[shapely.contains_xy(q2, *pts.T)]
        dens = max(1, int(len(pts) * 0 + n)); pts = pts[:dens]
        for x, z in pts:
            u = r.random(); a = r.uniform(0, 6.28); t = (np.cos(a), np.sin(a))
            if u < .62: dec('gommes', (x, z), t, 2.6, 2.6, .9)
            elif u < .8: k = int(vt.nearest(Point(x, z))); v = voies[k]; t = Axe(v)(v['g'].project(Point(x, z)))[1]; dec('tampon', (x, z), t, .55, .7, .85)
            elif u < .86: dec('plaque%d' % r.integers(1, 5), (x, z), t, .6, .6, .8)
            else: dec('tache%d' % r.integers(1, 4), (x, z), t, 1.8, 1.8)
# pas d'avaloir ni de plaque sur un pictogramme ou un passage piéton
uvn = lambda n: (AT[n][0] / 2048, AT[n][1] / 2048); cle_ = lambda q: (round(float(q[1][:, 0].min()), 4), round(float(q[1][:, 1].min()), 4)); K_ = {(round(uvn(n)[0], 4), round(uvn(n)[1], 4)): n for n in AT}; nm = [K_.get(cle_(q), '') for q in Q]
pic = np.array([q[0].mean(0) for q, n in zip(Q, nm) if n in ('velo', 'BUS', 'LIVRAISON', 'fauteuil') or n.startswith('fleche')] + vus); tp = cKDTree(pic)
Q = [q for q, n in zip(Q, nm) if not (n in ('avaloir', 'grille') or n.startswith(('plaque', 'rustine', 'fissure'))) or tp.query(q[0].mean(0))[0] > 1.9]
pickle.dump(dict(peinture=P, decalque=Q), open(EQ + 'marques.pkl', 'wb'), protocol=4); pickle.dump(places, open(EQ + 'places.pkl', 'wb'))
print('peinture', len(P), 'décalques', len(Q), dict(nd), 'places', len(places))
