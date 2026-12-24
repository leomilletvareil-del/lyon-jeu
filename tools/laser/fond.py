"""Laser 2018 (ept/) -> grilles de sol : ept/h_2m.npy (zone de jeu + 512 m, 2 m) et ept/loin_16m.npz (zone + 3,2 km, 16 m : h, eau).
usage : fond.py"""
import time, numba as nb
from commun import *
from outils import comble
E = LAS + 'ept/'; LX0, LZ0 = GX0 - 3200, GZ0 - 3200; LNX, LNZ = (NX - 1 + 6400) // 16 + 1, (NZ - 1 + 6400) // 16 + 1
@nb.njit(cache=True)
def accu(p, c, A, W, x0, z0, pas, k):
    nz, nx = A.shape
    for i in range(len(p)):
        if c[i] != k: continue
        a = int(np.floor((p[i, 0] * .01 - x0) / pas + .5)); b = int(np.floor((p[i, 1] * .01 - z0) / pas + .5))
        if 0 <= a < nx and 0 <= b < nz: A[b, a] += p[i, 2] * .01; W[b, a] += 1
if __name__ == '__main__':
    t = time.time(); x0, z0 = GX0 - 512, GZ0 - 512; f = (NZ // 2 + 513, NX // 2 + 513); A = np.zeros(f, np.float32); W = np.zeros(f, np.float32); B = np.zeros((LNZ, LNX), np.float64); V = np.zeros((LNZ, LNX), np.float64); Be = B.copy(); Ve = V.copy(); n = 0
    for g in sorted(os.listdir(E)):
        if not g.endswith('.npz') or g.count('-') != 3: continue
        d = np.load(E + g); p, c = d['p'], d['c']; n += len(p); accu(p, c, A, W, x0, z0, 2., 2); accu(p, c, B, V, LX0, LZ0, 16., 2); accu(p, c, Be, Ve, LX0, LZ0, 16., 9)
    print(n, 'points, sol à 2 m :', round(float((W > 0).mean()), 3), ', à 16 m :', round(float((V > 0).mean()), 3)); h = comble(A, W); np.save(E + 'h.tmp.npy', h); os.replace(E + 'h.tmp.npy', E + 'h_2m.npy'); del A, W, h
    eau = np.where(Ve > 2, Be / np.maximum(Ve, 1), np.nan); sauve(E + 'loin_16m.npz', h=comble(B.astype(np.float32), V.astype(np.float32)), n=V.astype(np.int32), eau=eau.astype(np.float32), ne=Ve.astype(np.int32), x0=LX0, z0=LZ0); print(round(time.time() - t, 1), 's')
