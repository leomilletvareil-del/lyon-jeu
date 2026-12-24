"""Photo aérienne 2023 de la Métropole, 5 cm par pixel, prise par le service de cartes (WMS), par carrés de 128 m calés sur les tuiles du jeu : 1 Mo et 3 s par carré, au lieu de 220 Mo par dalle TIFF.
usage : ortho5.py I_J …   (secteurs de 512 m)      ortho5.py --efface I_J …
vue(x0, z0, x1, z1, pas) : image BVR de la zone, en repère du jeu (une ligne = z croissant), pas en mètres ; télécharge ce qui manque
large(x0, z0, x1, z1, l) : image réduite d'une grande zone, l pixels de large (une seule requête)
Piège du serveur : l'échelle ne doit pas être un multiple exact de 5 cm (erreur « Scale ») : d'où 2552 pixels pour 128 m."""
import os, sys, subprocess, math, functools, time
import numpy as np, cv2
OX, OY = 1842511.1137, 5174721.0176; D5 = '/home/claude/raw/eq_rues/ortho/'; D = '/home/claude/raw/eq_rues/ortho128/'; X0, Z0, T, N = -1280, -2176, 128, 2552
W = 'https://download.data.grandlyon.com/wms/grandlyon?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&STYLES=&CRS=EPSG:3946&FORMAT=image/jpeg&LAYERS=grandlyon:ortho_2023'
def requete(x0, z0, x1, z1, w, h, f, essais=2 if os.environ.get('LYON_FERME') else 5):
    u = f'{W}&BBOX={x0 + OX:.3f},{OY - z1:.3f},{x1 + OX:.3f},{OY - z0:.3f}&WIDTH={w}&HEIGHT={h}'; t = f'{f}.{os.getpid()}.tmp'
    for k in range(essais):
        subprocess.run(['curl', '-s', '-m', '45', '--connect-timeout', '10', '-o', t, u])
        if os.path.exists(t) and os.path.getsize(t) > 2000:
            with open(t, 'rb') as q: ok = q.read(2) == b'\xff\xd8'
            if ok: os.replace(t, f); return True
        time.sleep(2 + 4 * k)
    if os.path.exists(t): os.remove(t)
    return False
def chemin(i, j): return f'{D}{i}_{j}.jpg'
def prend(i, j):
    """carré de 128 m numéro (i, j), mêmes numéros que les tuiles du jeu"""
    f = chemin(i, j)
    if os.path.exists(f): return True
    os.makedirs(D, exist_ok=True); x, z = X0 + i * T, Z0 + j * T; return requete(x, z, x + T, z + T, N, N, f)
def couvert(i, j):
    """carré déjà donné par les dalles de 500 m du centre ?"""
    x, z = X0 + i * T, Z0 + j * T; return all(os.path.exists(f'{D5}{math.floor((a + OX) / 500) * 5}_{math.floor((OY - b) / 500) * 5}.jpg') for a in (x, x + T - .01) for b in (z + .01, z + T))
def carres(I, J, m=44):
    """carrés que lit un secteur (marge comprise)"""
    f = lambda a, o, d: math.floor((a + d - o) / T); x, z = X0 + I * 512, Z0 + J * 512; return [(i, j) for i in range(f(x, X0, -m), f(x, X0, 512 + m) + 1) for j in range(f(z, Z0, -m), f(z, Z0, 512 + m) + 1)]
def secteur(I, J): return all([couvert(*q) or prend(*q) for q in carres(I, J)])
def libere(I, J, finis, tous):
    """efface les carrés dont plus aucun secteur à faire n'a besoin"""
    reste = {q for a, b in tous if (a, b) not in finis and abs(a - I) < 2 and abs(b - J) < 2 for q in carres(a, b)}
    for q in carres(I, J):
        if q not in reste and os.path.exists(chemin(*q)): os.remove(chemin(*q))
@functools.lru_cache(6)
def _lit(f, red): return cv2.imread(f, {1: cv2.IMREAD_COLOR, 2: cv2.IMREAD_REDUCED_COLOR_2, 4: cv2.IMREAD_REDUCED_COLOR_4, 8: cv2.IMREAD_REDUCED_COLOR_8}[red]) if os.path.exists(f) else None
def vue(x0, z0, x1, z1, pas=.05, telecharge=True):
    w, h = int(round((x1 - x0) / pas)), int(round((z1 - z0) / pas)); out = np.zeros((h, w, 3), np.uint8); red = next(r for r in (8, 4, 2, 1) if .05 * r <= pas + 1e-9 or r == 1); dej = []
    def colle(a, X, Z, p):
        M = np.array([[pas / p, 0, (x0 - X + pas / 2) / p - .5], [0, pas / p, (z0 - Z + pas / 2) / p - .5]]); r = cv2.warpAffine(a, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE); c = [max(0, math.ceil((X - x0) / pas - .5 - 1e-6)), min(w, math.ceil((X + a.shape[1] * p - x0) / pas - .5 - 1e-6)), max(0, math.ceil((Z - z0) / pas - .5 - 1e-6)), min(h, math.ceil((Z + a.shape[0] * p - z0) / pas - .5 - 1e-6))]
        if c[1] > c[0] and c[3] > c[2]: out[c[2]:c[3], c[0]:c[1]] = r[c[2]:c[3], c[0]:c[1]]
    if os.path.isdir(D5):                                                   # dalles de 500 m déjà là (centre)
        for i in range(math.floor((x0 + OX) / 500), math.floor((x1 + OX - 1e-6) / 500) + 1):
            for j in range(math.floor((OY - z1) / 500), math.floor((OY - z0 - 1e-6) / 500) + 1):
                f = f'{D5}{i * 5}_{j * 5}.jpg'
                if os.path.exists(f): colle(_lit(f, red), i * 500 - OX, OY - (j + 1) * 500, .05 * red); dej.append((i * 500 - OX, OY - (j + 1) * 500))
    for i in range(math.floor((x0 - X0) / T), math.floor((x1 - X0 - 1e-6) / T) + 1):
        for j in range(math.floor((z0 - Z0) / T), math.floor((z1 - Z0 - 1e-6) / T) + 1):
            X, Z = X0 + i * T, Z0 + j * T; a0, b0, a1, b1 = max(X, x0), max(Z, z0), min(X + T, x1), min(Z + T, z1)
            if all(any(p <= a < p + 500 and q <= b < q + 500 for p, q in dej) for a in (a0, a1 - .01) for b in (b0, b1 - .01)): continue
            if telecharge: prend(i, j)
            a = _lit(chemin(i, j), red)
            if a is not None: colle(a, X, Z, T / a.shape[1])
    return out
def large(x0, z0, x1, z1, l):
    f = f'/tmp/ortho_large_{os.getpid()}.jpg'; h = int(round(l * (z1 - z0) / (x1 - x0)))
    if not requete(x0, z0, x1, z1, l, h, f): return None
    a = cv2.imread(f); os.remove(f); return a
if __name__ == '__main__':
    A = [a for a in sys.argv[1:] if not a.startswith('--')]
    for a in A:
        I, J = map(int, a.split('_')); L = [q for q in carres(I, J) if not couvert(*q)]; t = time.time()
        if '--efface' in sys.argv: [os.remove(chemin(*q)) for q in L if os.path.exists(chemin(*q))]
        else: print(a, sum(prend(*q) for q in L), 'sur', len(L), round(time.time() - t), 's', flush=True)
