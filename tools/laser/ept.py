"""Laser 2018 (octree EPT de la Métropole de Lyon) : sol et eau à résolution choisie, pour les communes voisines et le lointain.
usage : ept.py [--fond 6] [--ville 8] [--duree 1000]
  lointain : toute la zone de jeu + 3,2 km, noeuds jusqu'à la profondeur --fond (5,9 m entre points)
  ville    : là où le modèle de terrain manque, dans la zone de jeu, jusqu'à la profondeur --ville (1,5 m)
Sortie : /home/claude/raw/laser/ept/<d-x-y-z>.npz {p: (n,3) int32 cm (x, z, y du jeu), c: classe}, sol (2) et eau (9) seulement."""
import time, subprocess, argparse, concurrent.futures as cf
from commun import *
B = 'https://download.data.grandlyon.com/files/grandlyon/imagerie/mnt2018/lidar/ept/'; E = LAS + 'ept/'
XE, YE, ZE, COTE_E = 1825803.0, 5150047.0, -23574.0, 47936.0
def va(url, f):
    if not os.path.exists(f):
        r = subprocess.run(['curl', '-s', '-f', '--retry', '5', '--retry-delay', '3', '-m', '200', '-o', f + '.tmp', url]); 
        if r.returncode: raise OSError(f'{url} : {r.returncode}')
        os.replace(f + '.tmp', f)
    return f
def boite(k):
    d, x, y, z = map(int, k.split('-')); c = COTE_E / 2 ** d; return XE + x * c - OX, OY - (YE + (y + 1) * c), XE + (x + 1) * c - OX, OY - (YE + y * c)    # x0, z0, x1, z1
def hierarchie(zone, dmax):
    """noeuds {clé: points} qui touchent la zone, jusqu'à dmax"""
    H = {}; file = ['0-0-0-0']; os.makedirs(E + 'h', exist_ok=True)
    while file:
        r = file.pop(); d = json.load(open(va(B + f'ept-hierarchy/{r}.json', E + f'h/{r}.json')))
        for k, n in d.items():
            if int(k.split('-')[0]) > dmax or not zone(*boite(k)): continue
            if n == -1:
                if k != r: file.append(k)
            else: H[k] = n
    return H
def noeud(k):
    import laspy
    s = E + k + '.npz'
    if os.path.exists(s): return 0
    f = va(B + f'ept-data/{k}.laz', E + k + '.laz'); l = laspy.read(f); c = np.asarray(l.classification); m = (c == 2) | (c == 9)
    p = np.stack([np.asarray(l.x)[m] - OX, OY - np.asarray(l.y)[m], np.asarray(l.z)[m] - Y0], 1); np.savez(s + '.tmp.npz', p=np.round(p * 100).astype(np.int32), c=c[m].astype(np.uint8)); os.replace(s + '.tmp.npz', s); os.remove(f); return int(m.sum())
if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('--fond', type=int, default=6); q.add_argument('--ville', type=int, default=8); q.add_argument('--duree', type=float, default=1000); q.add_argument('--compte', action='store_true'); q.add_argument('--telecharge', action='store_true'); a = q.parse_args(); t = time.time(); os.makedirs(E, exist_ok=True)
    Z = (GX0 - 3200, GZ0 - 3200, GX0 + NX + 3200, GZ0 + NZ + 3200); loin = hierarchie(lambda x0, z0, x1, z1: x0 < Z[2] and x1 > Z[0] and z0 < Z[3] and z1 > Z[1], a.fond)
    M = np.load(LAS + 'tin/h_1m.npy', mmap_mode='r')[::16, ::16]; vide = ~np.isfinite(np.array(M)); f = np.zeros_like(vide)
    for I, J in fins(): f[(J - J0) * 32:(J - J0 + 1) * 32 + 1, (I - I0) * 32:(I - I0 + 1) * 32 + 1] = True
    vide &= f
    def pres(x0, z0, x1, z1):
        i0, i1 = int((x0 - GX0) // 16), int((x1 - GX0) // 16) + 1; j0, j1 = int((z0 - GZ0) // 16), int((z1 - GZ0) // 16) + 1
        return i1 > 0 and j1 > 0 and i0 < vide.shape[1] and j0 < vide.shape[0] and vide[max(j0, 0):j1, max(i0, 0):i1].any()
    ville = hierarchie(pres, a.ville); T = dict(loin); T.update(ville); L = sorted(T, key=lambda k: (int(k.split('-')[0]), math.hypot((boite(k)[0] + boite(k)[2]) / 2, (boite(k)[1] + boite(k)[3]) / 2)))
    for d in range(11): 
        s = [k for k in L if k.startswith(f'{d}-')]
        if s: print('profondeur', d, len(s), 'noeuds', round(sum(T[k] for k in s) / 1e6, 1), 'Mpoints')
    if a.compte: sys.exit()
    L = [k for k in L if not os.path.exists(E + k + '.npz')]; print('reste', len(L), flush=True); n = 0
    if a.telecharge:                                                       # réseau seulement, sans calcul : hors de la file d'attente
        with cf.ThreadPoolExecutor(6) as ex: list(ex.map(lambda k: va(B + f'ept-data/{k}.laz', E + k + '.laz'), L))
        print('téléchargé', round(time.time() - t), 's'); sys.exit()
    with cf.ThreadPoolExecutor(4) as ex:                                   # quatre téléchargements de front, la lecture reste en file
        for i in range(0, len(L), 16):
            if time.time() - t > a.duree: print('pas fini', len(L) - i); sys.exit(3)
            list(ex.map(lambda k: va(B + f'ept-data/{k}.laz', E + k + '.laz'), L[i:i + 16]))
            for k in L[i:i + 16]: n += noeud(k)
    print('fini', round(n / 1e6, 1), 'Mpoints de sol', round(time.time() - t), 's')
