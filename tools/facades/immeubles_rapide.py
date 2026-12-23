"""Lance tools/ville/immeubles.py avec le relief gardé en mémoire (np.load rouvre et décompresse le .npz à chaque accès : des heures sinon).
  tools/verrou.sh python3 tools/facades/immeubles_rapide.py"""
import os, sys, runpy, warnings, numpy as np
warnings.filterwarnings('ignore', category=DeprecationWarning)
V = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ville')
lire = np.load
np.load = lambda p, *a, **k: dict(lire(p, *a, **k))
sys.path.insert(0, V)
runpy.run_path(os.path.join(V, 'immeubles.py'), run_name='__main__')
