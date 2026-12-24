"""Après une récolte d'immeubles neufs : refait la liste (trie_neufs.py) et prévient dans docs/journal/demandes.md, une seule fois.     usage : neufs_fini.py"""
import subprocess, sys, time, glob, json
from commun import *
r = subprocess.run([sys.executable, '-W', 'ignore', ICI + '/trie_neufs.py'], capture_output=True, text=True).stdout.strip(); L = json.load(open(LAS + 'neufs/liste.json')); vieux = [os.path.basename(f)[:-5] for f in glob.glob(LAS + 'neufs/*_*.json') if os.path.getmtime(f) < time.time() - 6 * 3600]
f = RAC + '/docs/journal/demandes.md'; s = open(f, encoding='utf-8').read(); m = 'immeubles neufs recalculés, tours comprises'
if m not in s: s = s.rstrip('\n') + f"\n- [ ] À FAÇADES-PHOTO et FAÇADES-3D, de LASER ({time.strftime('%-H h %M')}, automatique) : **{m}** dans `raw/laser/neufs/` ({len(L)} dans Lyon, liste dans `neufs/liste.json`). L'ancien calcul coupait les tours à toit étagé : tour Silex 2 à 36 m au lieu de 110 (129 avec sa couronne de verre). Mêmes identifiants, mêmes fichiers : à reprendre à votre prochain calcul" + (f" ; {len(vieux)} secteurs sont restés à l'ancienne version ({' '.join(sorted(vieux)[:30])})" if vieux else '') + '.\n'; open(f + '.tmp', 'w', encoding='utf-8').write(s); os.replace(f + '.tmp', f)
print(r[:300], '| anciens :', len(vieux))
