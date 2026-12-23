"""Prend un ou plusieurs immeubles ordinaires comme maquette d'un monument absent des maquettes remarquables -> pkl/rem/ORD_<CLE>.pkl.  python3 depuis_ordinaire.py <cle> <arr> <BUILDINGID…>  [boîte x0,z0,x1,z1]"""
import sys, pickle, os, numpy as np
from liste import REM, PKL
cle, a = sys.argv[1], int(sys.argv[2]); ids = [v for v in sys.argv[3:] if ',' not in v]; b = next(([float(x) for x in v.split(',')] for v in sys.argv[3:] if ',' in v), None); L = []
for o in pickle.load(open(PKL + f'bati_{a}.pkl', 'rb')):
    if o['id'] in ids:
        S = [s for s in o['surfs'] if b is None or (b[0] <= s['rings'][0][:, 0].mean() <= b[2] and b[1] <= s['rings'][0][:, 2].mean() <= b[3])]; L.append(dict(id=o['id'], surfs=S))
f = REM + f'ORD_{cle.upper()}.pkl'; pickle.dump(L, open(f + '.t', 'wb')); os.replace(f + '.t', f); print(cle, len(L), 'immeubles', sum(len(o['surfs']) for o in L), 'faces')
