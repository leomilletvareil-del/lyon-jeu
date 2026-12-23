"""Façades sur rue de plain-pied, allégées : une fiche par secteur, tirée de /home/claude/raw/ville/s_I_J.pkl (refaite quand il change) -> /home/claude/raw/eq_devantures/fac/s_I_J.pkl
fiche = { bats: [{ id, adr, st, emp (polygone), mo, fa: [{ k (rang dans b['facades']), o, d, n, L, v0, v1, s, rue, nums: [(u, '12 bis')], seuils: [(u, largeur, altitude)], portes }] }] }
Une « chaîne » = les façades qui se suivent le long du trottoir (un îlot) ; abscisse s, de gauche à droite pour qui regarde les façades depuis la rue."""
import os, sys, pickle, json, math, functools
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
RAW = os.environ.get('LYON_RAW', '/home/claude/raw/'); EQ = RAW + 'eq_devantures/'; FERME = 'LYON_FERME' in os.environ; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); TX0, TZ0, COTE = -1280., -2176., 512.
@functools.lru_cache(maxsize=1)
def monuments():
    p = R + '/public/ville/monuments/emprises.json'
    try: return {i: m['cle'] for m in json.load(open(p)) for i in m.get('ids_batiments', [])}
    except OSError: return {}
def pied(f): return f['v0'] - max(f['sol'] or [f['v0']]) < 1.5 and f['v1'] - f['v0'] > 2.4 and f['v1'] - max(f['sol'] or [f['v0']]) > 2.0
def seuils(S):
    """seuils relevés, sans doublon (le plan les donne parfois deux fois)"""
    out = []
    for u, w, y in sorted((q[:3] for q in S), key=lambda q: q[:2]):
        if not out or u - out[-1][0] > .35: out.append((u, w, y))
    return out
@functools.lru_cache(maxsize=12)
def fiche(I, J):
    src, p = f'{RAW}ville/s_{I}_{J}.pkl', f'{EQ}fac/s_{I}_{J}.pkl'
    if FERME: return pickle.load(open(p, 'rb')) if os.path.exists(p) else []
    if not os.path.exists(src): return []
    if os.path.exists(p) and os.path.getmtime(p) > max(os.path.getmtime(src), os.path.getmtime(os.path.abspath(__file__))): return pickle.load(open(p, 'rb'))
    out = []
    for T in pickle.load(open(src, 'rb')).values():
        for b in T:
            fa = [dict(k=k, o=f['o'], d=f['d'], n=f['n'], L=f['L'], v0=f['v0'], v1=f['v1'], s=f['sol'] or (f['v0'], f['v0']), rue=f.get('rue'), nums=sorted(f.get('nums', [])), seuils=seuils(f.get('seuils', [])), portes=f.get('portes', [])) for k, f in enumerate(b['facades']) if f['cl'] == 'rue' and pied(f)]
            if fa: out.append(dict(id=b['id'], adr=b['adr'], st=b['style'], an=b['an'], us=b['usage'], nom=b['nom'], emp=b['emprise'], mo=monuments().get(b['id']), c=b['c'], fa=fa))
    os.makedirs(EQ + 'fac', exist_ok=True); pickle.dump(out, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p); return out
def zone(I, J, marge=80):
    """immeubles du secteur et ceux des voisins à moins de `marge` mètres du bord -> liste (immeuble, dedans ?)"""
    x0, z0 = TX0 + I * COTE, TZ0 + J * COTE; out = []
    for i in (I - 1, I, I + 1):
        for j in (J - 1, J, J + 1):
            for b in fiche(i, j):
                x, z = b['c']
                if (i, j) == (I, J) or x0 - marge < x < x0 + COTE + marge and z0 - marge < z < z0 + COTE + marge: out.append((b, (i, j) == (I, J)))
    return out
def fin(f): return f['o'][0] + f['d'][0] * f['L'], f['o'][1] + f['d'][1] * f['L']
def chaines(F, joint=1.7):
    """F = [façade] -> [[rangs, dans l'ordre]] : le bout droit de l'une touche le bout gauche de la suivante"""
    if not F: return []
    A = np.array([f['o'] for f in F]); B = np.array([fin(f) for f in F]); t = cKDTree(A); C = []
    for i in range(len(F)):
        for j in t.query_ball_point(B[i], joint):
            if i == j: continue
            d = math.hypot(*(B[i] - A[j])); c = F[i]['d'][0] * F[j]['d'][0] + F[i]['d'][1] * F[j]['d'][1]; C.append((d - .25 * c + (.0 if F[i]['b'] == F[j]['b'] else .1), i, j))
    s, p = {}, {}
    for _, i, j in sorted(C):
        if i in s or j in p: continue
        s[i] = j; p[j] = i
    vus, out = set(), []
    for i in list(range(len(F))):                              # d'abord les chaînes ouvertes, depuis leur début
        if i in p or i in vus: continue
        L = [i]; vus.add(i)
        while L[-1] in s and s[L[-1]] not in vus: L.append(s[L[-1]]); vus.add(L[-1])
        out.append(L)
    for i in range(len(F)):                                    # puis les îlots fermés, coupés à l'angle le plus franc
        if i in vus: continue
        L = [i]; vus.add(i)
        while s[L[-1]] not in vus: L.append(s[L[-1]]); vus.add(L[-1])
        a = [F[L[k - 1]]['d'][0] * F[L[k]]['d'][0] + F[L[k - 1]]['d'][1] * F[L[k]]['d'][1] for k in range(len(L))]; k = int(np.argmin(a)); out.append(L[k:] + L[:k])
    return out
PORTE = .75                                                       # demi-largeur d'une porte d'allée ordinaire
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
