"""Terrain et voisins pour la page d'essai seulement (pas pour le jeu) : tools/monuments/lab/sol.bin (grille 2 m) et voisins.glb"""
import pickle, os, sys, json, numpy as np
from numba import njit
from soupe import *; from maquette import *; from liste import *; import glb
X0, Z0, PAS, NX, NZ = -1150, -2050, 2, 1100, 1450

@njit(cache=True)
def raster(P, H):
    for t in range(len(P)):
        a, b, c = P[t]
        x0 = max(int(np.ceil((min(a[0], b[0], c[0]) - X0) / PAS)), 0); x1 = min(int(np.floor((max(a[0], b[0], c[0]) - X0) / PAS)), NX - 1)
        z0 = max(int(np.ceil((min(a[2], b[2], c[2]) - Z0) / PAS)), 0); z1 = min(int(np.floor((max(a[2], b[2], c[2]) - Z0) / PAS)), NZ - 1)
        d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])
        if abs(d) < 1e-9: continue
        for j in range(z0, z1 + 1):
            for i in range(x0, x1 + 1):
                x = X0 + i * PAS - a[0]; z = Z0 + j * PAS - a[2]
                u = (x * (c[2] - a[2]) - (c[0] - a[0]) * z) / d; v = ((b[0] - a[0]) * z - x * (b[2] - a[2])) / d
                if u >= -1e-6 and v >= -1e-6 and u + v <= 1 + 1e-6:
                    y = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])
                    if y > H[j, i]: H[j, i] = y

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lab'); os.makedirs(D, exist_ok=True)
H = np.full((NZ, NX), -1e9)
for k in (1, 2, 4, 5):
    o = pickle.load(open(PKL + f'tin_{k}.pkl', 'rb')); P = []
    for b in o:
        for s in b['surfs']:
            r = s['rings'][0]
            if len(r) == 4: P.append(r[:3])
            else:
                q = triangule(s['rings']); 
                if q: P.extend(q[0])
    raster(np.array(P), H); del o, P; print(k, flush=True)
H -= 168; H[H < -100] = -6.5
(np.round(H * 50).astype('<i2')).tofile(D + '/sol.bin')
rempl = {i for v in BATIMENTS.values() for _, i in v[2]}
L = []
for k in (1, 2, 4, 5):
    for i, o in ((o['id'], o) for o in pickle.load(open(PKL + f'bati_{k}.pkl', 'rb'))):
        if i in rempl: continue
        c = o['surfs'][0]['rings'][0][0]
        if not (-1100 < c[0] < 1000 and -2000 < c[2] < 750): continue
        for s in o['surfs']:
            if s['t'] == 'G': continue
            r = triangule(s['rings'])
            if r is None: continue
            L.append((r[0] - (0, 168, 0), s['t'] == 'R', c[0], c[2]))
P = np.concatenate([a for a, *_ in L]); R = np.concatenate([np.full(len(a), b) for a, b, *_ in L])
print(len(P), 'triangles voisins')
C = np.where(R[:, None], (150, 85, 62), (205, 190, 165)).astype('u1')
# par cases de 256 m
c = np.floor(P[:, 0][:, [0, 2]] / 256).astype(int); cases = np.unique(c, axis=0); nd = []
for q in cases:
    k = (c == q).all(1); p = P[k]; n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    nd.append(dict(nom=f'{q[0]}_{q[1]}', prims=[dict(attrs=dict(POSITION=p.reshape(-1, 3).astype('f4'), NORMAL=np.repeat(n, 3, 0).astype('f4'), COLOR_0=np.c_[np.repeat(C[k], 3, 0), np.full(len(p) * 3, 255, 'u1')].astype('u1')), idx=np.arange(len(p) * 3), mat=0)]))
glb.ecrit('/tmp/voisins.glb', nd, [], [dict(name='voisin', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.95))])
