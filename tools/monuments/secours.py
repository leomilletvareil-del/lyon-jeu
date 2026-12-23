"""Modèle proche de secours, en deux secondes : triangles du niveau moyen + photo en pleine définition déjà présente dans <cle>.glb. À employer quand un modèle proche est abîmé et que sa fabrication complète attend ; fabrique.py le remplace ensuite.
  python3 secours.py [clés…]      (sans argument : tous ceux dont les triangles sont plats)"""
import sys, os, json, struct, subprocess, numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); JEU = os.path.abspath(os.path.join(ICI, '../..')); sys.path.insert(0, ICI)
import glb
DEST = os.path.join(JEU, 'public/ville/monuments/'); ETAPES = '/home/claude/raw/eq_monuments/etapes/'


def lit(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 20 + n + 8; v = j['bufferViews'][j['images'][0]['bufferView']]; a = o + v.get('byteOffset', 0); return j, b[a:a + v['byteLength']]


for c in sys.argv[1:]:
    f = DEST + c + '.glb'; j, im = lit(f); z = np.load(ETAPES + c + '.npz'); at = {k[2:]: z[k] for k in z.files if k.startswith('m_') and k != 'm_idx'}; idx = z['m_idx'].astype('u4'); I = idx.reshape(-1, 3); k = (I[:, 0] == I[:, 1]) | (I[:, 1] == I[:, 2]) | (I[:, 0] == I[:, 2]); plat = k.mean(); I = I[~k]; idx = I.reshape(-1)
    if im[:4] != b'RIFF' or plat > .5: print(c, 'impossible', im[:4], plat); continue
    t = f'/tmp/sec_{os.getpid()}'; mats = [dict(name=c, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=.9))]; glb.ecrit(t + '.glb', [dict(nom='gros', prims=[dict(attrs=at, idx=idx, mat=0)])], [im], mats)
    subprocess.run(['node', os.path.join(ICI, 'compresse.mjs'), t + '.glb', t + '.c.glb', '16'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); os.remove(t + '.glb'); n = os.path.getsize(t + '.c.glb'); import shutil; shutil.copy(t + '.c.glb', f + '.part'); os.replace(f + '.part', f); os.remove(t + '.c.glb'); print(c, len(I), 'tri,', n // 1024, 'Ko')
