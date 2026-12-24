"""Points de sol du laser 2018 (octree EPT, jusqu'à la profondeur 9 : 8 points au m2 dont la moitié au sol) pour le relief fin.
N = Nuage(secteurs) ; N.prepare((I, J)) lance les téléchargements ; N.fenetre(x0, z0, cote) -> {sol, soln, pont, pontn, eau} au pas de 0,5 m (médiane par case, cm ; RIEN = rien), même forme que dalles.fenetre.
Les nœuds lus sont gardés dans ept/n/ tant qu'un secteur à venir en a besoin."""
import time, threading, concurrent.futures as cf
import requests
from commun import *
import ept as E, dalles as DA
D = LAS + f"ept/n{os.environ.get('LASER_N', '')}/"; PROF = 9; CL = {2: 0, 10: 1, 9: 2}
def liste_noeuds(marge, prof=PROF):
    """{secteur: [nœuds]} pour tous les secteurs fins, calculé une fois"""
    import pickle; g = LAS + 'ept/noeuds.pkl'
    if os.path.exists(g): return pickle.load(open(g, 'rb'))
    S = sorted(set(fins()) | {(I, J) for I in range(5) for J in range(6)}); R = [(origine(*q)[0] - marge, origine(*q)[1] - marge, origine(*q)[0] + COTE + marge, origine(*q)[1] + COTE + marge) for q in S]; T = set(S)
    def pres(x0, z0, x1, z1):
        if x1 - x0 > 3000: return any(x0 < r[2] and x1 > r[0] and z0 < r[3] and z1 > r[1] for r in R)
        I, J = secteur(x0 - marge, z0 - marge); K, L = secteur(x1 + marge, z1 + marge); return any((i, j) in T for i in range(I, K + 1) for j in range(J, L + 1))
    B = {k: E.boite(k) for k in E.hierarchie(pres, prof)}; o = {q: [k for k, b in B.items() if b[0] < r[2] and b[2] > r[0] and b[1] < r[3] and b[3] > r[1]] for q, r in zip(S, R)}; pickle.dump(o, open(g + '.tmp', 'wb')); os.replace(g + '.tmp', g); return o
class Nuage:
    def __init__(s, secteurs, marge=64):
        os.makedirs(D, exist_ok=True); s.S = list(secteurs); s.marge = marge; T = liste_noeuds(marge); s.n = {q: T[q] for q in s.S}; s.dernier = {}
        for i, q in enumerate(s.S):
            for k in s.n[q]: s.dernier[k] = i
        s.rang = {q: i for i, q in enumerate(s.S)}; s.ex = cf.ThreadPoolExecutor(8); s.f = {}; s.loc = threading.local(); s.cache = {}
        for f in os.listdir(D):
            if f.split('.')[0] not in s.dernier: os.remove(D + f)
    def _prend(s, k):
        f = D + k + '.laz'
        if os.path.exists(D + k + '.npz') or os.path.exists(f): return
        if not hasattr(s.loc, 's'): s.loc.s = requests.Session()
        for e in range(6):
            try: r = s.loc.s.get(E.B + f'ept-data/{k}.laz', timeout=90); r.raise_for_status(); open(f + '.tmp', 'wb').write(r.content); os.replace(f + '.tmp', f); return
            except Exception as x: err = x; time.sleep(1.5 * (e + 1))
        raise err
    def prepare(s, q):
        for k in s.n.get(q, []):
            if k not in s.f and k not in s.cache: s.f[k] = s.ex.submit(s._prend, k)
    def noeud(s, k):
        """(points (n,3) int32 : x, z, y en cm du jeu ; classe 0 sol, 1 pont, 2 eau)"""
        if k in s.cache: return s.cache[k]
        f = D + k + '.npz'
        if not os.path.exists(f):
            import laspy
            if k in s.f: s.f.pop(k).result()
            else: s._prend(k)
            l = laspy.read(D + k + '.laz'); c = np.asarray(l.classification); m = (c == 2) | (c == 10) | (c == 9); X = np.asarray(l.X)[m]; Y = np.asarray(l.Y)[m]; Z = np.asarray(l.Z)[m]; o, e = l.header.offsets, l.header.scales
            p = np.stack([np.round((X * e[0] + o[0] - OX) * 100), np.round((OY - Y * e[1] - o[1]) * 100), np.round((Z * e[2] + o[2] - Y0) * 100)], 1).astype(np.int32); c = np.where(c[m] == 2, 0, np.where(c[m] == 10, 1, 2)).astype(np.uint8)
            np.savez(f + '.tmp.npz', p=p, c=c); os.replace(f + '.tmp.npz', f); os.remove(D + k + '.laz')
        d = np.load(f); s.cache[k] = (d['p'], d['c']); return s.cache[k]
    def fenetre(s, q, cote=None):
        x0, z0 = origine(*q); x0 -= s.marge; z0 -= s.marge; n = (COTE + 2 * s.marge) * 2 + 1; P, C = [], []
        for k in s.n[q]: p, c = s.noeud(k); P.append(p); C.append(c)
        P = np.concatenate(P); C = np.concatenate(C); O = {}
        for nom, k in (('sol', 0), ('pont', 1), ('eau', 2)): N, Z = cases_cm(P, C, k, x0 * 100, z0 * 100, 50, n); O[nom], _, O[nom + 'n'] = DA.resume(N, Z, n)
        return O
    def fini(s, q):
        """oublie les nœuds dont plus personne n'a besoin"""
        i = s.rang[q]
        for k in s.n[q]:
            if s.dernier[k] <= i:
                s.cache.pop(k, None)
                if os.path.exists(D + k + '.npz'): os.remove(D + k + '.npz')
        if len(s.cache) > 400:
            for k in list(s.cache)[:len(s.cache) - 400]: s.cache.pop(k)
import numba as nb
@nb.njit(cache=True)
def cases_cm(P, C, k, x0, z0, pas, n):
    N = np.zeros(n * n + 1, np.int64); h = pas // 2; m = 0
    for i in range(len(P)):
        if C[i] != k: continue
        a = (P[i, 0] - x0 + h) // pas; b = (P[i, 1] - z0 + h) // pas
        if 0 <= a < n and 0 <= b < n: N[b * n + a + 1] += 1; m += 1
    for q in range(n * n): N[q + 1] += N[q]
    Z = np.empty(m, np.int32); w = N[:-1].copy()
    for i in range(len(P)):
        if C[i] != k: continue
        a = (P[i, 0] - x0 + h) // pas; b = (P[i, 1] - z0 + h) // pas
        if 0 <= a < n and 0 <= b < n: q = b * n + a; Z[w[q]] = P[i, 2]; w[q] += 1
    return N, Z
