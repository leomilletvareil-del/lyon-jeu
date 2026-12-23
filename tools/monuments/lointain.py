"""Assemble la version lointaine de tous les monuments : un seul fichier, un seul atlas 4096 -> lointain.glb + monuments.json"""
import os, sys, json, subprocess, numpy as np, cv2, glob
import atlas, glb
from fabrique import ETAPES, DEST, TOUT, NUM, indexe, ICI
W = 4096; E = atlas.Emballeur(W, W); img = np.full((W, W, 3), 127, np.uint8); nd = []; info = []
L = [(k, np.load(ETAPES + k + '.npz')) for k, *_ in TOUT if os.path.exists(ETAPES + k + '.npz')]
L.sort(key=lambda q: -q[1]['img'].shape[0])
tot = [0, 0]
for cle, z in L:
    c = z['img'].shape[0]; x, y = E.pose(c, c); img[y:y + c, x:x + c] = z['img']
    for niv, p in (('m', 'm_'), ('l', 'l_')):
        at = {k[2:]: z[k] for k in z.files if k.startswith(p)}
        at['TEXCOORD_0'] = ((at['TEXCOORD_0'] * (c - 1) + .5 + np.array([x, y])) / W).astype('f4')
        a, i = indexe(at); nd.append(dict(nom=f'{cle}|{niv}', prims=[dict(attrs=a, idx=i, mat=0)])); tot[niv == 'l'] += len(i) // 3
    nu = z['nuit']; _, genre, nom, *_ = TOUT[NUM[cle]]
    info.append(dict(cle=cle, nom=nom, genre=genre, n=int(z['numero']), min=z['lo'].round(1).tolist(), max=z['hi'].round(1).tolist(), bas=nu[:3].round(3).tolist(), haut=nu[3:6].round(3).tolist(), force=round(float(nu[6]), 2)))
glb.ecrit('/tmp/lointain0.glb', nd, [atlas.webp(img, 78)], [dict(name='lointain', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=.9))])
subprocess.run(['node', os.path.join(ICI, 'compresse.mjs'), '/tmp/lointain0.glb', '/tmp/lointain1.glb', '14'], check=True, stdout=subprocess.DEVNULL)
subprocess.run(['node', os.path.join(ICI, 'simplifie.mjs'), '/tmp/lointain1.glb', '/tmp/lointain2.glb'], check=True); import shutil; shutil.copy('/tmp/lointain2.glb', DEST + 'lointain.part'); os.replace(DEST + 'lointain.part', DEST + 'lointain.glb')
json.dump(info, open(DEST + 'monuments.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('moyen', tot[0], 'loin', tot[1], os.path.getsize(DEST + 'lointain.glb') // 1024, 'Ko')
