"""Fabrique un véhicule : python3 fabrique.py <nom> [finesse] -> /home/claude/raw/eq_vehicules/atelier/<nom>.glb (à passer ensuite dans compresse.mjs)."""
import sys, time, importlib
MODULES = {'autos': .012, 'deuxroues': None, 'fourgons': .014, 'lourds': None, 'transport': None, 'nautique': None, 'volants': None, 'rails': None}
def recettes():
    R = {}
    for m, h in MODULES.items():
        try: M = importlib.import_module(m)
        except ModuleNotFoundError as e:
            if e.name == m: continue
            raise
        for n, f in M.RECETTES.items(): R[n] = (f, h)
    return R
if __name__ == '__main__':
    R = recettes()
    if len(sys.argv) < 2 or sys.argv[1] == 'liste': print(' '.join(R)); sys.exit()
    if sys.argv[1] == 'lourds': print(' '.join(n for n, (f, h) in R.items() if h or f.__module__ in ('lourds', 'rails', 'transport') or n.startswith('peniche'))); sys.exit()  # plus de 500 Mo : à passer par le verrou
    n = sys.argv[1]; f, h = R[n]; h = float(sys.argv[2]) if len(sys.argv) > 2 else h; t = time.time(); V = f(h) if h else f(); print(n, 'dessiné', round(time.time()-t, 1), 's'); V.nom = V.meta['nom'] = n; k = dict(tourne=False); k.update(getattr(V, 'regl', {})); V.ecrit(**k); print(n, 'écrit', round(time.time()-t, 1), 's')
