"""Triangles du modèle de terrain 2018 (tin_<arr>.pkl) -> tableau compact, limité à la zone du jeu.
usage : tin_npz.py <arr>   ->  /home/claude/raw/eq_rues/tin_<arr>.npz {t: (n,3,3) float32, uv: (n,3,2) float32, k: (n,) uint8, tex: noms}"""
import sys, pickle, os, gc
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../ville'))
RAW = '/home/claude/raw/'
X0, X1, Z0, Z1 = -1480, 1352, -2376, 1096
arr = sys.argv[1]
pk = f'{RAW}pkl/tin_{arr}.pkl'
if not os.path.exists(pk):
    import glob, gml
    g = glob.glob(f'{RAW}maq/{arr}EME/*/*TIN_2018.gml')
    if not g: sys.exit('gml absent')
    o = gml.lire(g[0]); pickle.dump(o, open(pk + '.tmp', 'wb'), protocol=4); os.replace(pk + '.tmp', pk)
else:
    gc.disable(); o = pickle.load(open(pk, 'rb')); gc.enable()
T, U, K, noms = [], [], [], {}
for ob in o:
    for s in ob['surfs']:
        r = s['rings'][0]
        if r[:, 0].max() < X0 or r[:, 0].min() > X1 or r[:, 2].max() < Z0 or r[:, 2].min() > Z1: continue
        n = len(r) - 1
        uv = s['uv'][0] if s['uv'] is not None else np.full((len(r), 2), np.nan, np.float32)
        k = noms.setdefault(s['tex'] or '', len(noms))
        for i in range(1, n - 1):
            T.append(r[[0, i, i + 1]]); U.append(uv[[0, i, i + 1]]); K.append(k)
T = np.array(T, np.float32).reshape(-1, 3, 3)
np.savez(f'{RAW}eq_rues/tin_{arr}.npz', t=T, uv=np.array(U, np.float32).reshape(-1, 3, 2), k=np.array(K, np.uint8), tex=np.array(list(noms)))
print(arr, T.shape, len(noms), T.reshape(-1, 3).min(0) if len(T) else '', T.reshape(-1, 3).max(0) if len(T) else '')
