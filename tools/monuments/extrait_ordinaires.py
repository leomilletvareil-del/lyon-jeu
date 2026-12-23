"""Sort des gros fichiers d'arrondissement les seuls bâtiments ordinaires remplacés par un monument -> /home/claude/raw/pkl/ord/<arr>_<id>.pkl (quelques Ko chacun). Un arrondissement par processus :
  for a in 1 2 3 4 5 6 7 8 9; do ../verrou.sh python3 extrait_ordinaires.py $a; done"""
import sys, os, pickle, resource
from liste import BATIMENTS, PKL
a = int(sys.argv[1]); D = PKL + 'ord/'; os.makedirs(D, exist_ok=True); ids = {b for v in BATIMENTS.values() for x, b in v[2] if x == a and not os.path.exists(f'{D}{x}_{b}.pkl')}
if ids:
    for o in pickle.load(open(PKL + f'bati_{a}.pkl', 'rb')):
        if o['id'] in ids: pickle.dump(o['surfs'], open(f'{D}{a}_{o["id"]}.pkl.t', 'wb')); os.replace(f'{D}{a}_{o["id"]}.pkl.t', f'{D}{a}_{o["id"]}.pkl'); ids.discard(o['id'])
print(a, 'reste', ids, f'{resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024:.0f} Mo')
