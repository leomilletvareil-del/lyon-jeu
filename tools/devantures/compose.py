"""Rez-de-chaussée d'une façade : les locaux vus sur la photo (rd.lots), les commerces rattachés à cette façade, les portes -> les lots définitifs.
  lots, note = compose(L, lots, C, f=None, dev=False, style='', graine='')
L largeur ; lots = rd.lots de la tuile ; C = commerces [{u, a, b, porte, com (fiche du registre)}] dans l'ordre ; f = fiche de facades.py (seuils, numéros, entrées) ou None ; dev = rez-de-chaussée invisible sur la photo.
Programmation dynamique : chaque commerce prend une suite de baies voisines (ou partage une baie large), sans passer par-dessus une porte ; la porte d'allée est cherchée parmi les places plausibles."""
import math, hashlib
from rattache import LARG, PORTE, portes_sures
INF = 1e9
def al(s): return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xffffffff
def r2(v): return round(float(v), 2)
CLES = ('nom', 'cat', 'cuisine', 'terrasse', 'h', 'ho', 'hp', 'vide', 'etat', 'conf', 'pres', 'tab', 'mar', 'id', 'ang', 'pl', 'inc', 'co')
def nu_(l): return {k: v for k, v in l.items() if k not in CLES}
def defait_portes(L, lots, sures):
    """retire les portes d'allée posées au milieu de la façade sur la seule foi du numéro, et recolle le local qu'elles coupaient"""
    out, mobiles = [], []; lots = sorted((dict(l) for l in lots), key=lambda l: l['u0'])
    for k, l in enumerate(lots):
        m = (l['u0'] + l['u1']) / 2
        if l['t'] in ('porte', 'cochere') and l.get('num') and abs(m / L - .5) < .13 and not any(abs(m - p[0]) < .7 for p in sures) and l['u1'] - l['u0'] < 3.2:
            mobiles.append(l); g = out[-1] if out else None; d = lots[k + 1] if k + 1 < len(lots) else None
            if g and d and g['t'] == d['t'] and abs(l['u0'] - g['u1'] - .25) < .03 and abs(d['u0'] - l['u1'] - .25) < .03: d['u0'] = g['u0']; d['_recolle'] = 1; out.pop(); d['pt'] = (g.get('pt') or []) + (d.get('pt') or []) or None; d.get('pt') or d.pop('pt')
            elif g and abs(l['u0'] - g['u1'] - .25) < .03: g['u1'] = r2(l['u1'] if d is None else min(l['u1'], d['u0'] - .05)); g['_recolle'] = 1
            elif d and abs(d['u0'] - l['u1'] - .25) < .03: d['u0'] = r2(max(l['u0'], g['u1'] + .05 if g else l['u0'])); d['_recolle'] = 1
            else: out.append(dict(nu_(l), t='fenetre', _libre=1)); out[-1].pop('num', None)
        else: out.append(l)
    return out, mobiles
def cout(c, A, B, U, dev):
    """un commerce sur l'étendue [A, B], faite des baies U"""
    w, m, u, cat = B - A, (A + B) / 2, c['u'], c['com']['cat']; v = .14 * abs(u - m) if A - .2 <= u <= B + .2 else .14 * w / 2 + .6 * (A - u if u < A else u - B)
    if c.get('porte'): p = (c['porte'][0] + c['porte'][1]) / 2; v += 0 if A - .4 <= p <= B + .4 else 1.2
    w0 = LARG[cat]; v += .45 * (math.log(max(w, .5) / w0) / .6) ** 2 + (2.5 if w < 1.25 else 0) + (.25 * (w - 12) if w > 12 and w0 < 12 else 0)
    ty = [q['t'] for q in U]
    if 'boutique' not in ty: v += (.15 if dev else .9) if 'fenetre' in ty else (.5 if dev else 1.5) if 'libre' in ty else 1.8
    v += .5 * sum(q['t'] == 'libre' for q in U[1:-1]) + .6 * sum(q['t'] in ('porte', 'cochere') for q in U) * (len(U) > 1)
    if c.get('angle') and (A > .35 * 8 and u < 5 and c['a'] < .1 or c['a'] >= .1 and B < c['b'] - 2.8): v += 1.5                 # la seconde vitrine d'un commerce d'angle touche l'angle
    v += .25 * sum(q['t'] == 'garage' for q in U); return v
def murs(L, U, dev):
    """ajoute entre les baies les pans de mur libres assez larges : la photo de 2018 n'a pas tout vu, un vrai commerce peut s'y ouvrir"""
    out, c = [], .1
    for l in sorted(U, key=lambda l: l['u0']) + [dict(u0=L - .1, u1=L, t='fin')]:
        if l['u0'] - c > 1.9: out.append(dict(u0=r2(c + .1), u1=r2(l['u0'] - .1), t='libre'))
        if l['t'] != 'fin': out.append(l)
        c = max(c, l['u1'])
    return out
def morceau(c, a, b):
    """étendue d'un commerce posé sur un pan de mur libre : la largeur de son métier, autour de sa place"""
    w = min(b - a, 1.1 * LARG[c['com']['cat']]); m = min(max(c['u'], a + w / 2), b - w / 2); return m - w / 2, m + w / 2
def range_(units, C, dev):
    """units : baies triées ; portes numérotées et murs coupent. -> (coût, [(commerce ou None, i0, i1, a, b)])"""
    n, m = len(units), len(C); V = [[INF] * (m + 1) for _ in range(n + 1)]; Q = [[None] * (m + 1) for _ in range(n + 1)]; V[0][0] = 0.; pn = sum(l['t'] in ('porte', 'cochere') for l in units); num = any(l.get('num') for l in units)
    coupe = [l['t'] == 'mur' or l['t'] in ('porte', 'cochere') and (bool(l.get('num')) or pn == 1) for l in units]      # une porte sans numéro peut être une vitrine mal lue, sauf si c'est la seule
    for i in range(n + 1):
        for j in range(m + 1):
            v = V[i][j]
            if v >= INF: continue
            if j < m and v + C[j]['rate'] < V[i][j + 1]: V[i][j + 1] = v + C[j]['rate']; Q[i][j + 1] = (i, j, None)
            if i == n: continue
            x = units[i]; s = (.35 if dev else 1.15) if x['t'] == 'boutique' else 0
            if v + s < V[i + 1][j]: V[i + 1][j] = v + s; Q[i + 1][j] = (i, j, 'x')
            if coupe[i]: continue
            if j < m:                                          # une suite de baies
                for e in range(i, min(n, i + 8)):
                    if coupe[e] or e > i and units[e]['u0'] - units[e - 1]['u1'] > 1.9: break
                    A, B = morceau(C[j], x['u0'], x['u1']) if e == i and x['t'] == 'libre' else (x['u0'], units[e]['u1'])
                    if e > i and 'libre' in (x['t'], units[e]['t']): continue      # une suite commence et finit par une baie
                    if B - A > 26: break
                    q = v + cout(C[j], A, B, units[i:e + 1], dev)
                    if q < V[e + 1][j + 1]: V[e + 1][j + 1] = q; Q[e + 1][j + 1] = (i, j, 'r', A, B)
            for k in range(2, min(7, m - j + 1)):              # plusieurs commerces dans une baie large, ou sur un même pan de mur
                W = x['u1'] - x['u0']
                if W / k < 1.7: break
                g = C[j:j + k]; b = [x['u0']] + [min(max((g[t]['u'] + g[t + 1]['u']) / 2, x['u0'] + 1.6 * (t + 1)), x['u1'] - 1.6 * (k - 1 - t)) for t in range(k - 1)] + [x['u1']]
                if any(b[t + 1] - b[t] < 1.3 for t in range(k)): continue
                E = [morceau(g[t], b[t], b[t + 1]) if x['t'] == 'libre' else (b[t], b[t + 1]) for t in range(k)]; q = v + .45 * (k - 1) + sum(cout(g[t], *E[t], [x], dev) for t in range(k))
                if q < V[i + 1][j + k]: V[i + 1][j + k] = q; Q[i + 1][j + k] = (i, j, 's', E)
    out, i, j = [], n, m
    while (i, j) != (0, 0):
        a, b, k, *z = Q[i][j]
        if k == 'r': out.append((C[b], a, i - 1, z[0], z[1]))
        elif k == 's': out += [(C[b + t], a, a, *z[0][t]) for t in range(j - b - 1, -1, -1)]
        elif k is None: out.append((C[b], None, None, 0, 0))
        else: out.append((None, a, a, units[a]['u0'], units[a]['u1']))
        i, j = a, b
    return V[n][m], out[::-1]
def fiche_lot(c):
    """ce que le jeu lit dans un lot (format de docs/equipes/boutiques.md, « Relevé des devantures »)"""
    k = c['com']; o = dict(conf={'sur': 2, 'probable': 1}.get(k['conf'], 0))
    if k['etat'] == 'vide': o.update(cat='vacant', etat='vide')
    else:
        if k.get('nom'): o['nom'] = k['nom']
        o.update(cat=k['cat'], etat='ouvert')
        if k.get('cuisine'): o['cuisine'] = k['cuisine']
        if k.get('terrasse'): o['terrasse'] = True
        if k.get('ho'): o['ho'] = k['ho']
        if k.get('tabac') and k['cat'] != 'tobacco': o['tab'] = 1
    o['id'] = k['id']
    if c.get('angle'): o['ang'] = 1
    return o
PLAQUES = {'doctors': 'Médecins', 'dentist': 'Chirurgiens-dentistes', 'bureau:lawyer': 'Avocats', 'bureau:notary': 'Notaires', 'bureau:architect': 'Architectes', 'bureau:accountant': 'Experts-comptables', 'soin:physiotherapist': 'Kinésithérapeutes', 'soin:psychotherapist': 'Psychologues', 'soin:nurse': 'Infirmiers', 'soin:midwife': 'Sages-femmes', 'soin:speech_therapist': 'Orthophonistes', 'soin:podiatrist': 'Pédicure-podologue', 'bureau:diplomatic': 'Consulat', 'bureau:insurance': 'Assurances', 'bureau:association': 'Association'}
def compose(L, lots, C, f=None, dev=False, style='', graine=''):
    """voir en tête ; les établissements du registre (flou) et les cabinets ne prennent que des vitrines restées sans nom, les autres cabinets deviennent des plaques à la porte d'allée"""
    cour = [c['com']['nom'] for c in C if c['rang'] == 5 and c['com'].get('nom')]; C = [c for c in C if c['rang'] != 5]; vifs = [c for c in C if c['rang'] < 3 and not c.get('flou')]; out, note = compose1(L, lots, vifs, f, dev, style, graine); libres = [l for l in out if l['t'] == 'boutique' and not l.get('nom') and not l.get('cat') and l['u1'] - l['u0'] > 1.3]
    noms = {l.get('nom') for l in out}; reste = sorted((c for c in C if c not in vifs), key=lambda c: (c['rang'] if c.get('flou') else 3.5 if c['rang'] == 3 and c['com']['cat'] not in PLAQUES else 5, c['com']['preuve'] or '')); note['remplis'] = 0
    for c in reste:
        if c['rang'] == 3 and c['com']['cat'] in PLAQUES or c['com'].get('nom') in noms and c['com'].get('nom'): continue
        if c.get('flou') and c['rang'] == 1 and dev and not libres:      # rez-de-chaussée invisible en 2018 : une enseigne déclarée, avec des salariés, a bien une vitrine
            l = max((l for l in out if l['t'] == 'fenetre'), key=lambda l: l['u1'] - l['u0'], default=None)
            if l is None or l['u1'] - l['u0'] < 1.4 or vifs: continue
            l['t'] = 'boutique'; libres = [l]
        if not libres: break
        l = min(libres, key=lambda l: (abs((l['u0'] + l['u1']) / 2 - c['u']) if not c.get('flou') else -(l['u1'] - l['u0']))); libres.remove(l); l.update(fiche_lot(c)); noms.add(l.get('nom')); note['remplis'] += 1
    # vitrine restée sans nom, collée à une boutique nommée : c'est la même (photo lue en plusieurs baies)
    k = 0
    while k < len(out):
        l = out[k]
        if l['t'] == 'boutique' and not l.get('nom') and not l.get('cat'):
            V = [out[j] for j in (k - 1, k + 1) if 0 <= j < len(out) and out[j]['t'] == 'boutique' and out[j].get('nom') and max(out[j]['u0'], l['u0']) - min(out[j]['u1'], l['u1']) < 1.3]; V = [q for q in V if max(q['u1'], l['u1']) - min(q['u0'], l['u0']) < max(9, 1.9 * LARG[q['cat']])]
            if V: q = min(V, key=lambda q: (q['u1'] - q['u0']) / LARG[q['cat']]); q['u0'], q['u1'] = min(q['u0'], l['u0']), max(q['u1'], l['u1']); q.update({'pt': sorted(q.get('pt', []) + l['pt'])} if l.get('pt') else {}); out.pop(k); continue
        k += 1
    pl = sorted({PLAQUES[c['com']['cat']] for c in C if c['rang'] == 3 and c['com']['cat'] in PLAQUES}); d = next((l for l in out if l['t'] in ('porte', 'cochere') and l.get('num')), None) or next((l for l in out if l['t'] in ('porte', 'cochere')), None)
    if pl and d: d['pl'] = pl[:5]
    if cour and d: d['co'] = cour[:4]                          # boutiques au fond de la cour : leur nom à la porte
    return out, note
def compose1(L, lots, C, f=None, dev=False, style='', graine=''):
    C = sorted((dict(c, rate=dict([(1, 7.), (2, 4.), (3, .9)])[c['rang']] if c['com']['etat'] != 'vide' else 3.) | ({'rate': 1.1} if c.get('angle') else {}) for c in C), key=lambda c: c['u']); sures, libres = portes_sures(f) if f else ([], [])
    base, mob = defait_portes(L, lots, sures); note = dict(absents=[], portes=len(mob)); nums = [l['num'] for l in mob] + [n for n in libres if n not in [l['num'] for l in mob] and not any(q.get('num') == n for q in base)]
    if not C and not mob: return lots, note
    # ---- où mettre la porte d'allée quand on ne le sait pas : on essaie toutes les places plausibles, la meilleure gagne
    def places(num, fixes):
        lg = min(3.0, max((l['u1'] - l['u0'] for l in mob), default=1.45)); lg = lg if L > 14 and lg > 2 else 1.45; S = [q for q in (f['seuils'] if f else []) if .75 < q[1] < 3.4]; P = []
        for l in base:                                         # porte vue sur la photo sans numéro
            if l['t'] in ('porte', 'cochere') and not l.get('num'): P.append((l['u0'], l['u1'], (-1.6 if not dev else -.2) + (.5 if l['t'] == 'cochere' and L < 12 else 0), l))
        for u, w, _ in S: P.append((u - max(w, 1.1) / 2, u + max(w, 1.1) / 2, -1.1 + (1.5 if any(c.get('porte') and abs((c['porte'][0] + c['porte'][1]) / 2 - u) < .3 for c in C) else 0), None))
        g = al(graine + 'cote'); large = L > 13 or style == 'haussmann' and L > 11; P += [(.12, .12 + lg, (.5 if large else .0) + .25 * g, None), (L - .12 - lg, L - .12, (.5 if large else .0) + .25 * (1 - g), None), (L / 2 - lg / 2, L / 2 + lg / 2, .1 if large else .55, None)]
        for c, d in zip(C, C[1:]): m = (c['u'] + d['u']) / 2; P.append((m - lg / 2, m + lg / 2, .35, None))
        return [p + (num,) for p in P if p[0] >= -.05 and p[1] <= L + .05 and all(min(p[1], q[1]) - max(p[0], q[0]) < -.4 for q in fixes)]
    def essaie(E):
        U = [dict(l) for l in base]; malus = 0.
        for a, z, v, vue, num in E:
            malus += v; N = []
            for l in U:
                if vue is not None and l['u0'] == vue['u0'] and l['t'] == vue['t']: continue
                c = min(l['u1'], z) - max(l['u0'], a)
                if c <= .05: N.append(l); continue
                if l['t'] in ('porte', 'cochere', 'garage') and vue is None: malus += 3; N.append(l); continue
                if l['t'] == 'boutique' and not dev and l['u0'] + .6 < a and z < l['u1'] - .6: malus += 1.3                 # une vitrine vue d'un seul tenant n'est pas coupée par une porte
                for t in (dict(l, u1=r2(a - .2)), dict(l, u0=r2(z + .2))):
                    if t['u1'] - t['u0'] > (1.2 if l['t'] == 'boutique' else .7): N.append(t)
            U = N + [dict(u0=r2(max(a, 0)), u1=r2(min(z, L)), t='porte' if z - a <= 2.1 else 'cochere', num=num, **({'te': vue['te']} if vue and vue.get('te') else next(({'te': l['te']} for l in mob if l.get('te')), {})))]; malus += sum(1.4 for c in C if a - .15 < c['u'] < z + .15 and c['rang'] < 3)
        U.sort(key=lambda l: l['u0']); U = libre_partage(L, U, C) if dev else U; U = murs(L, U, dev) if any(c['rang'] < 3 for c in C) else U; v, S_ = range_(U, C, dev); return v + malus, S_, U
    fixes = []; best = essaie([])
    for num in nums:                                           # la meilleure place de chaque porte, l'une après l'autre
        T = [(essaie(fixes + [p]), p) for p in places(num, fixes)]
        if T: best, p = min(T, key=lambda t: t[0][0]); fixes.append(p)
    _, S_, U = best; out = []
    for c, i, e, a, b in S_:
        if c is None:
            if U[i]['t'] != 'libre': out.append(nu_(U[i]))
            continue
        if i is None:
            if c['rang'] < 3 and not c.get('angle'): note['absents'].append(c['id'])
            continue
        g = U[i:e + 1]; te = max((q for q in g if q.get('te')), key=lambda q: q['u1'] - q['u0'], default={}).get('te'); pt = [p for q in g for p in q.get('pt', []) if p[0] > a - .3 and p[1] < b + .3]
        if c.get('porte') and not any(abs(p[0] - c['porte'][0]) < .5 for p in pt): pt.append([r2(max(a, c['porte'][0])), r2(min(b, c['porte'][1]))])
        out.append(dict(u0=r2(a), u1=r2(b), t='boutique', **fiche_lot(c), **({'te': te} if te else {}), **({'pt': [p for p in sorted(pt) if p[1] - p[0] > .4]} if any(p[1] - p[0] > .4 for p in pt) else {})))
    for c in [c for c in C if c['id'] in note['absents'] and c['com']['etat'] != 'vide']:
        if force(L, out, c): note['absents'].remove(c['id']); note['forces'] = note.get('forces', 0) + 1
    out.sort(key=lambda l: l['u0']); prec = 0.
    for l in out:
        for k in [k for k in l if k.startswith('_')]: del l[k]
        l['u0'] = r2(max(l['u0'], prec)); l['u1'] = r2(min(max(l['u1'], l['u0'] + .3), L)); prec = l['u1']
    return [l for l in out if l['u1'] - l['u0'] > .28], note
def force(L, out, c):
    """un vrai commerce que rien n'a pu loger : il prend la baie ou le pan de mur le plus proche, à défaut la moitié d'une grande vitrine voisine"""
    out.sort(key=lambda l: l['u0']); u = c['u']; D = [l for l in out if l['t'] in ('porte', 'cochere')]; K = []; e = 0.
    for l in out + [dict(u0=L, u1=L, t='fin')]:
        if l['u0'] - e > 1.45: K.append((abs((e + l['u0']) / 2 - u) + .4, 'mur', e + .1, l['u0'] - .1))
        e = max(e, l['u1'])
        if l['t'] in ('fenetre', 'garage') and l['u1'] - l['u0'] > .9 or l['t'] in ('porte', 'cochere') and not l.get('num') and (len(D) > 1 or L > 1.3 and L < 2.6): K.append((abs((l['u0'] + l['u1']) / 2 - u) + {'fenetre': 0, 'garage': 1., 'cochere': 1.2, 'porte': 1.8}[l['t']], l, l['u0'], l['u1']))
        if l['t'] == 'boutique' and l['u1'] - l['u0'] > 3.4: K.append((abs((l['u0'] + l['u1']) / 2 - u) + 2.5, l, l['u0'], l['u1']))
    if not K: return False
    _, l, a, b = min(K, key=lambda k: k[0])
    if l != 'mur' and l['t'] == 'boutique':
        m = (a + b) / 2
        if u < m: l['u0'] = r2(m + .06); b = m - .06
        else: l['u1'] = r2(m - .06); a = m + .06
        out.append(dict(u0=r2(a), u1=r2(b), t='boutique', **fiche_lot(c))); return True
    if l != 'mur': out.remove(l)
    g = max([q['u1'] for q in out if q['u1'] <= a + .05], default=0.) + .12; d = min([q['u0'] for q in out if q['u0'] >= b - .05], default=L) - .12; w = max(b - a, min(d - g, 1.1 * LARG[c['com']['cat']])); m = min(max(u, g + w / 2), d - w / 2) if d - g >= w else (g + d) / 2; a, b = max(g, min(a, m - w / 2)) if d - g > w else g, min(d, max(b, m + w / 2)) if d - g > w else d
    if b - a < 1.1: return False
    out.append(dict(u0=r2(a), u1=r2(b), t='boutique', **fiche_lot(c))); return True
def libre_partage(L, U, C):
    """rez-de-chaussée invisible : entre deux portes, les commerces se partagent toute la largeur, selon leur métier ; le reste garde ses fenêtres"""
    K = [l for l in U if l['t'] in ('porte', 'cochere', 'garage')]; bornes = [0.] + [v for l in K for v in (l['u0'] - .2, l['u1'] + .2)] + [L]; out = list(K)
    for a, b in zip(bornes[::2], bornes[1::2]):
        a, b = max(a, .12), min(b, L - .12); G = [c for c in C if a - .8 <= c['u'] <= b + .8 and c['rang'] < 3]; G = [c for c in G if not c.get('angle') or not any(q is not c and not q.get('angle') and abs(q['u'] - c['u']) < 3.2 for q in G)]; F = [l for l in U if l not in K and l['u1'] > a and l['u0'] < b]
        if b - a < 1.3 or not G: out += [l for l in F if l['u1'] - l['u0'] > .3]; continue
        G = G[:max(1, int((b - a) / 1.8))]; u = [min(max(c['u'], a + .5), b - .5) for c in G]; bord = [a] + [min(max((u[i] * LARG[G[i + 1]['com']['cat']] + u[i + 1] * LARG[G[i]['com']['cat']]) / (LARG[G[i]['com']['cat']] + LARG[G[i + 1]['com']['cat']]), a + 1.6 * (i + 1)), b - 1.6 * (len(G) - 1 - i)) for i in range(len(G) - 1)] + [b]
        for i, c in enumerate(G):
            w = 1.5 * LARG[c['com']['cat']]; p, q = bord[i], bord[i + 1]
            if q - p > w: m = min(max(u[i], p + w / 2), q - w / 2); p, q = m - w / 2, m + w / 2
            p, q = (p if i == 0 else p + .12), (q if i == len(G) - 1 else q - .12)
            if q - p > 1.2: out.append(dict(u0=r2(p), u1=r2(q), t='boutique'))
        pris = [l for l in out if l['t'] == 'boutique']
        for l in F:                                            # fenêtres restantes : là où aucun commerce ne va
            if all(min(l['u1'], q['u1']) - max(l['u0'], q['u0']) < .1 for q in pris): out.append(l)
    return sorted(out, key=lambda l: l['u0'])
