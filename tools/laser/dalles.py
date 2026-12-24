"""Laser 2023 de la Métropole de Lyon, dalle par dalle : télécharge (80 Mo), réduit en images compactes (3 Mo), efface.
usage : dalles.py [--duree 1200] [--liste]        code de sortie 3 = pas fini, relancer ; 4 = une autre boucle s'en occupe déjà ; 5 = quelques dalles ont échoué
Sortie : /home/claude/raw/laser/dalles/<XXXXX_YYYYY>.npz, lue par `lit(nom)` ou `fenetre(x0, z0, x1, z1)`.
Grilles calées sur le repère du jeu ; chaque case est CENTRÉE sur un multiple du pas (la case 0,5 m du nœud (10, 20) va de 9,75 à 10,25).
  sol   0,5 m  altitude médiane du sol (classe 2), cm          soln  nombre de points (255 au plus)
  veg   0,5 m  sommet de la végétation (3, 4, 5, 8), cm        vegn  nombre de points
  vegm  0,5 m  occupation verticale : bit k = de la végétation entre k et k+1 m au-dessus du sol (k = 0..31)
  bati  0,25 m point le plus haut du bâti (6), pas de 4 cm
  autre 0,5 m  altitude médiane du reste (1 : ponts, voitures, mobilier, câbles), cm ; autrex : le plus haut
  eau   4 m    altitude médiane de l'eau (9), cm
RIEN (-32768) = aucun point. Altitudes du jeu (NGF - 168)."""
import time, subprocess, argparse
import numba as nb
from commun import *
RIEN = -32768; D = LAS + 'dalles/'; TMP = LAS + 'tmp/'
URL = 'https://download.data.grandlyon.com/files/grandlyon/imagerie/mnt2023/lidar/laz/{}.laz'
N5, N25, N4 = 1002, 2003, 127                                            # cases par côté aux pas 0,5 ; 0,25 ; 4 m

@nb.njit(cache=True)
def resume(N, Z, n, mini=1):
    med = np.full(n * n, RIEN, np.int16); mx = np.full(n * n, RIEN, np.int16); nb_ = np.zeros(n * n, np.uint8)
    for q in range(n * n):
        a, b = N[q], N[q + 1]; m = b - a
        if m < mini: continue
        s = np.sort(Z[a:b]); med[q] = s[m // 2] if m & 1 else (s[m // 2 - 1] + s[m // 2]) // 2; mx[q] = s[-1]; nb_[q] = min(m, 255)
    return med.reshape(n, n), mx.reshape(n, n), nb_.reshape(n, n)
@nb.njit(cache=True)
def etages(N, Z, S, n):
    m = np.zeros(n * n, np.uint32); s = S.ravel()
    for q in range(n * n):
        for i in range(N[q], N[q + 1]):
            h = (Z[i] - s[q]) // 100
            if h >= 0: m[q] |= np.uint32(1) << np.uint32(min(h, 31))
    return m.reshape(n, n)
def cl(*k): v = np.zeros(256, np.bool_); v[list(k)] = True; return v
def comble(S):
    """sol continu grossier (pour compter les étages de végétation) : la case connue la plus proche, adoucie"""
    import cv2
    from scipy import ndimage as ndi
    t = S == RIEN
    if t.all(): return np.zeros(S.shape, np.int16)
    i = ndi.distance_transform_edt(t, return_distances=False, return_indices=True); f = S[tuple(i)].astype(np.float32)
    return np.where(t, cv2.GaussianBlur(f, (0, 0), 3), f).astype(np.int16)

# ---------- rangement compact : différences en deux dimensions puis zstd ----------
def code(a):
    import imagecodecs as ic
    b = a.astype(np.int32); b[1:] -= a[:-1]; c = b.copy(); c[:, 1:] -= b[:, :-1]
    u = c.astype({1: np.uint8, 2: np.uint16, 4: np.uint32}[a.itemsize]); o = np.frombuffer(u.tobytes(), np.uint8).reshape(-1, a.itemsize).T
    return np.frombuffer(ic.zstd_encode(o.tobytes(), level=9), np.uint8)
def decode(b, forme, type_):
    import imagecodecs as ic
    t = np.dtype(type_); o = np.frombuffer(ic.zstd_decode(b.tobytes()), np.uint8).reshape(t.itemsize, -1).T
    u = np.frombuffer(o.tobytes(), {1: np.uint8, 2: np.uint16, 4: np.uint32}[t.itemsize]).reshape(forme)
    return np.cumsum(np.cumsum(u, 1, dtype=u.dtype), 0, dtype=u.dtype).view(t)
def range_(nom, x0, z0, d, extra=None):
    out = dict(x0=x0, z0=z0)
    for k, a in d.items(): out['d_' + k] = code(a); out['f_' + k] = np.array(a.shape); out['t_' + k] = np.array(a.dtype.str)
    if extra: out.update(extra)
    os.makedirs(D, exist_ok=True); t = D + nom + '.tmp.npz'; np.savez(t, **out); os.replace(t, D + nom + '.npz')
def lit(nom, couches=None):
    f = np.load(D + nom + '.npz'); o = dict(x0=float(f['x0']), z0=float(f['z0']))
    for k in f.files:
        if k.startswith('d_') and (couches is None or k[2:] in couches): o[k[2:]] = decode(f[k], tuple(f['f_' + k[2:]]), str(f['t_' + k[2:]]))
    return o

def coin(nom):
    """coin nord-ouest de la grille d'une dalle, en repère du jeu, multiple de 4 m"""
    X, Y = (int(v) * 100 for v in nom.split('_')); return math.floor((X - OX) / 4) * 4.0, math.floor((OY - Y - 500) / 4) * 4.0
@nb.njit(cache=True)
def trie(X, Y, Z, C, dx, dz, n5, n25, n4, bati, compte):
    """une tranche de points : le bâti va tout de suite dans son image, les autres classes ressortent en (case, altitude) : 0 sol, 1 végétation, 2 reste, 3 eau"""
    g = np.full(32, -1, np.int8); g[2] = 0; g[3] = g[4] = g[5] = g[8] = 1; g[1] = 2; g[9] = 3; m = np.zeros(4, np.int64)
    for i in range(len(C)): compte[C[i] & 31] += 1; k = g[C[i] & 31]; m[max(k, 0)] += k >= 0
    I = [np.empty(m[k], np.int32) for k in range(4)]; H = [np.empty(m[k], np.int16) for k in range(4)]; w = np.zeros(4, np.int64)
    for i in range(len(C)):
        c = C[i] & 31; x = X[i] * .01 - dx; z = dz - Y[i] * .01; h = min(max(Z[i] - 16800, -32000), 32000)
        if c == 6:
            a = int(np.floor(x * 4 + .5)); b = int(np.floor(z * 4 + .5))
            if 0 <= a < n25 and 0 <= b < n25 and h > bati[b, a]: bati[b, a] = h
            continue
        k = g[c]
        if k < 0: continue
        f, n = (.25, n4) if k == 3 else (2., n5); a = int(np.floor(x * f + .5)); b = int(np.floor(z * f + .5))
        if 0 <= a < n and 0 <= b < n: I[k][w[k]] = b * n + a; H[k][w[k]] = h; w[k] += 1
    return [I[k][:w[k]] for k in range(4)], [H[k][:w[k]] for k in range(4)]
@nb.njit(cache=True)
def range_cases(I, H, n):
    """(case, altitude) -> (début de chaque case, altitudes rangées)"""
    N = np.zeros(n * n + 1, np.int64)
    for q in I: N[q + 1] += 1
    for q in range(n * n): N[q + 1] += N[q]
    Z = np.empty(len(I), np.int32); w = N[:-1].copy()
    for i in range(len(I)): q = I[i]; Z[w[q]] = H[i]; w[q] += 1
    return N, Z
def reduit(chemin, nom):
    """10 s de processeur et moins de 500 Mo par dalle : rien n'est gardé entre deux tranches que (case, altitude)"""
    import laspy
    x0, z0 = coin(nom); n5, n25, n4 = N5 + 8, N25 + 16, N4 + 1; b = np.full((n25, n25), RIEN, np.int16); compte = np.zeros(32, np.int64); G = [([], []) for _ in range(4)]; total = 0
    with laspy.open(chemin) as f:
        for p in f.chunk_iterator(1_500_000):
            a = p.array; I, H = trie(a['X'], a['Y'], a['Z'], a['raw_classification'], OX + x0, OZ_(z0), n5, n25, n4, b, compte); total += len(a)
            for k in range(4): G[k][0].append(I[k]); G[k][1].append(H[k])
    def cases_(k, n): i = np.concatenate(G[k][0]); h = np.concatenate(G[k][1]); G[k] = None; return range_cases(i, h, n)
    N, Z = cases_(0, n5); sol, _, soln = resume(N, Z, n5); N, Z = cases_(1, n5); _, veg, vegn = resume(N, Z, n5); vegm = etages(N, Z, comble(sol), n5); N, Z = cases_(2, n5); autre, autrex, _ = resume(N, Z, n5); N, Z = cases_(3, n4); eau, _, _ = resume(N, Z, n4, 8)
    bati = np.where(b == RIEN, RIEN, np.round(b / 4)).astype(np.int16); range_(nom, x0, z0, dict(sol=sol, soln=soln, veg=veg, vegn=vegn, vegm=vegm, bati=bati, autre=autre, autrex=autrex, eau=eau), dict(compte=compte)); return total, compte
def OZ_(z0): return OY - z0
def fenetre(x0, z0, cote, couches=('sol', 'soln', 'veg', 'vegn', 'vegm', 'bati', 'autre', 'autrex', 'eau')):
    """assemble les dalles sur le carré [x0, x0 + cote] x [z0, z0 + cote] (x0, z0, cote multiples de 4) ; None si une dalle manque. Rend {couche: grille}, nœuds x0 + i*pas compris."""
    x0, z0 = int(x0), int(z0); n = {k: cote * {'bati': 4, 'eau': 0}.get(k, 2) + 1 if k != 'eau' else cote // 4 + 1 for k in couches}; O = {}
    for k in couches: O[k] = np.zeros((n[k], n[k]), np.uint32 if k == 'vegm' else np.uint8) if k in ('soln', 'vegn', 'vegm') else np.full((n[k], n[k]), RIEN, np.int16)
    X0, X1 = (x0 - 1 + OX) / 100, (x0 + cote + 1 + OX) / 100; Y0_, Y1 = (OY - z0 - cote - 1) / 100, (OY - z0 + 1) / 100; tout = {f[:-4] for f in os.listdir(D) if f.endswith('.npz') and '.tmp' not in f}
    for a in range(int(X0 // 5) * 5, int(X1 // 5) * 5 + 1, 5):
        for b in range(int(Y0_ // 5) * 5, int(Y1 // 5) * 5 + 1, 5):
            nom = f'{a}_{b}'
            if nom not in tout:
                if nom in connues(): return None
                continue
            d = lit(nom, couches); q = {}
            for k in couches:
                r = {'bati': 4, 'eau': .25}.get(k, 2); i, j = int(round((d['x0'] - x0) * r)), int(round((d['z0'] - z0) * r)); s = d[k]; u0, v0 = max(i, 0), max(j, 0); u1, v1 = min(i + s.shape[1], n[k]), min(j + s.shape[0], n[k])
                if u1 > u0 and v1 > v0: q[k] = (slice(v0, v1), slice(u0, u1)), s[v0 - j:v1 - j, u0 - i:u1 - i]
            if 'sol' in q and 'soln' in q: g, s = q['sol']; m = q['soln'][1] > O['soln'][g]; O['sol'][g] = np.where(m, s, O['sol'][g]); O['soln'][g] = np.maximum(O['soln'][g], q['soln'][1])
            for k, (g, s) in q.items():
                if k in ('soln',) or (k == 'sol' and 'soln' in q): continue
                O[k][g] = O[k][g] | s if k == 'vegm' else np.maximum(O[k][g], s)
    return O
@functools.lru_cache(1)
def connues(): return {v['nom'].strip() for v in json.load(open(LAS + 'liste_laz.json'))['values']}
def faites():
    """dalles dont tout a été tiré et dont l'image réduite est effacée (suite.nettoie)"""
    f = D + 'faites.txt'; return set(open(f).read().split()) if os.path.exists(f) else set()
def liste():
    """dalles qui touchent les secteurs au relief fin, du centre vers les bords"""
    f = LAS + 'liste_laz.json'
    if not os.path.exists(f): subprocess.run(['curl', '-s', '-f', '-m', '120', '-o', f, 'https://download.data.grandlyon.com/ws/grandlyon/ima_gestion_images.imamnt2023laz500mcc46/all.json?maxfeatures=3000'], check=True)
    S = set(fins()); L = []
    for v in json.load(open(f))['values']:
        x0, z1 = v['x_min'] - OX, OY - v['y_min']; I, J = secteur(x0 + .5, z1 - 499.5); K, M = secteur(x0 + 499.5, z1 - .5)
        if any((i, j) in S for i in range(I, K + 1) for j in range(J, M + 1)): L.append((math.hypot(x0 + 250, z1 - 250 + 600), v['nom'].strip()))
    return [n for _, n in sorted(L)]
if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('noms', nargs='*'); q.add_argument('--duree', type=float, default=1200); q.add_argument('--liste', action='store_true'); q.add_argument('--garde'); q.add_argument('--une', action='store_true', help='une seule dalle : une quinzaine de secondes, sans passer par la file'); a = q.parse_args()
    import fcntl; os.makedirs(TMP, exist_ok=True); verrou = open('/tmp/laser-dalles', 'w')
    try: fcntl.flock(verrou, fcntl.LOCK_EX | fcntl.LOCK_NB)                 # une seule dalle à la fois sur le disque
    except OSError: sys.exit(0 if a.liste else 4)
    t0 = time.time(); L = a.noms or liste(); fini = faites(); reste = [n for n in L if not os.path.exists(D + n + '.npz') and (a.noms or n not in fini)]
    if a.liste: print(len(L), 'dalles, reste', len(reste)); sys.exit()
    for f in os.listdir(TMP):
        if f.endswith('.laz') and time.time() - os.path.getmtime(TMP + f) > 1800: os.remove(TMP + f)
    for i, n in enumerate(reste):
        if time.time() - t0 > a.duree or (a.une and i): sys.exit(3)
        t = time.time(); f = a.garde or TMP + n + '.laz'
        if not a.garde:
            r = subprocess.run(['curl', '-s', '-f', '--retry', '4', '--retry-delay', '5', '-m', '600', '-o', f, URL.format(n)])
            if r.returncode: print(n, 'téléchargement refusé', r.returncode, flush=True); continue
        t1 = time.time()
        try: m, c = reduit(f, n); print(n, round(m / 1e6, 1), 'Mpoints', {int(k): int(c[k]) for k in np.nonzero(c)[0]}, 'téléchargement', round(t1 - t, 1), 's, réduction', round(time.time() - t1, 1), 's,', os.path.getsize(D + n + '.npz') // 1024, 'Ko', flush=True)
        except Exception as e: print(n, 'ERREUR', repr(e), flush=True)
        finally:
            if not a.garde and os.path.exists(f): os.remove(f)
    if not a.noms and any(not os.path.exists(D + n + '.npz') and n not in faites() for n in L): sys.exit(5)                                       # des dalles ont échoué : à reprendre plus tard
