"""Range les résultats de la ferme du laser : relief -> raw/laser/relief/r_I_J.npz (centre : centre2/), arbres, haut, toits, neufs -> raw/laser/. Rien n'est publié : couture.py puis publie.py ensuite.
usage : laser_range.py <dossier reçu>"""
import os, sys, glob, shutil
import numpy as np
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/laser')
from commun import *
import dalles as DA
R = sys.argv[1]; n = {}; f = lambda a: np.where(a == DA.RIEN, np.nan, a * .005).astype(np.float32); mauvais = []
for g in sorted(glob.glob(R + '/relief/*.npz')):
    d = np.load(g); s = os.path.basename(g)[:-4]; I, J = map(int, s.split('_')); h, p, e = (DA.decode(d[k], (513, 513), '<i2') for k in ('h', 'p', 'eau')); h = np.round(h * .005, 3).astype(np.float32)
    if not np.isfinite(h).all() or h.min() < -30 or h.max() > 200: mauvais.append(s); continue
    c = bool(d['centre']); sauve(LAS + ('relief/centre2/' if c else 'relief/') + f'r_{s}.npz', h=h, p=np.round(f(p), 3), eau=f(e), src=DA.decode(d['src'], (513, 513), '|u1'), x0=origine(I, J)[0], z0=origine(I, J)[1], pas=1, part=float(d['part']), part23=float(d['part23'])); n['centre2' if c else 'relief'] = n.get('centre2' if c else 'relief', 0) + 1; os.remove(g)
for c in ('arbres', 'haut', 'toits', 'neufs'):
    os.makedirs(LAS + c, exist_ok=True)
    for g in glob.glob(f'{R}/{c}/*'): shutil.move(g, LAS + c + '/' + os.path.basename(g) + '.neuf'); os.replace(LAS + c + '/' + os.path.basename(g) + '.neuf', LAS + c + '/' + os.path.basename(g)); n[c] = n.get(c, 0) + 1
for g in sorted(glob.glob(R + '/journal_*.txt')):
    t = open(g, encoding='utf-8', errors='replace').read().split('\n'); m = [l for l in t if 'ÉCHEC' in l or 'ABANDON' in l or ' sur ' in l]; print(os.path.basename(g), '|', ' | '.join(x.strip()[-60:] for x in m[:12])); print('   ', [l for l in t if l.strip()][-1] if t else '')
print(n, 'refusés :', mauvais)
