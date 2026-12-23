"""Vue brute : toutes les maquettes telles quelles -> /home/claude/raw/eq_monuments/brut/<cle>.glb"""
import sys, os
from soupe import *; from maquette import *; from liste import *; import atlas, glb
D = '/home/claude/raw/eq_monuments/brut/'; os.makedirs(D, exist_ok=True)
tout = {**{k: v[1] for k, v in BATIMENTS.items()}, **{k: v[1] for k, v in OBJETS.items()}, **{k: v[1] for k, v in PONTS.items()}}
sans = enregistre('sans', np.full((16, 16, 3), (150, 160, 170), np.uint8))
for cle in (sys.argv[1:] or tout):
    s = en_soupe(charge(REM + tout[cle] + '.pkl')); s.U[s.T < 0] = 8; s.T[s.T < 0] = sans
    im = atlas.construit(s, 2048, lambda t, tr: 20)
    n = normales_lissees(s)
    glb.ecrit(D + cle + '.glb', [dict(nom=cle, prims=[dict(attrs=dict(POSITION=s.P.reshape(-1, 3).astype('f4'), NORMAL=n.reshape(-1, 3).astype('f4'), TEXCOORD_0=s.V.reshape(-1, 2).astype('f4')), idx=np.arange(len(s) * 3), mat=0)])],
              [atlas.webp(im)], [dict(name='photo', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=.9))])
    print(cle, len(s), os.path.getsize(D + cle + '.glb') // 1024, 'Ko', flush=True)
