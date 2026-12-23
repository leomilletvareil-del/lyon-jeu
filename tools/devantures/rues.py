"""Photos de rue -> mesures et textures des devantures. Toujours lancé par la place réservée :
  tools/verrou.sh python3 tools/devantures/rues.py reference I,J …          arêtes des murs officiels (1 à 3 min par secteur, une fois)
  tools/verrou.sh python3 tools/devantures/rues.py poses I,J [--rue "Rue Victor Hugo"]      vraie pose des panoramas utiles
  tools/verrou.sh python3 tools/devantures/rues.py accorde I,J                              les panoramas du secteur accordés ensemble -> poses/a_I_J.pkl
  tools/verrou.sh python3 tools/devantures/rues.py robes I,J [--rue …]      fusion, mesures, textures -> raw/eq_devantures/robes/r_I_J.pkl
  tools/verrou.sh python3 tools/devantures/rues.py tout I,J …               les trois, puis publie.py"""
import sys, os, re, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def secteurs(a): return [tuple(map(int, q.split(','))) for q in a if re.fullmatch(r'-?\d+,-?\d+', q)]
if __name__ == '__main__':
    a = sys.argv[1:]; quoi = a[0]; rue = a[a.index('--rue') + 1] if '--rue' in a else None
    for I, J in secteurs(a[1:]):
        t = time.time()
        if quoi in ('reference', 'tout'):
            from recale import reference
            r = reference(I, J); print((I, J), len(r), 'façades de référence,', sum(len(q['P']) for q in r.values()), 'arêtes', round(time.time() - t), 's', flush=True)
        if quoi in ('poses', 'tout'):
            from poses import poses
            r = poses(I, J, [rue] if rue else None, float(a[a.index('--duree') + 1]) if '--duree' in a else 1e9)
        if quoi in ('accorde', 'tout'):
            import pickle; from accorde import accorde, EQ
            D = pickle.load(open(f'{EQ}poses/s_{I}_{J}.pkl', 'rb')); b = [float(v) for v in a[a.index('--boite') + 1].split(',')] if '--boite' in a else None; D = {i: d for i, d in D.items() if 'pose' in d and (not b or b[0] < d['pose'][0] < b[1] and b[2] < d['pose'][2] < b[3])}; Q = accorde(I, J, D); p = f'{EQ}poses/a_{I}_{J}.pkl'; pickle.dump(Q, open(p + '.tmp', 'wb')); os.replace(p + '.tmp', p); print((I, J), len(Q), 'panoramas accordés', round(time.time() - t), 's', flush=True)
        if quoi in ('robes', 'tout'):
            from robes import robes
            r = robes(I, J, [rue] if rue else None, '--sd' not in a, a[a.index('--facades') + 1].split('+') if '--facades' in a else None); print((I, J), len(r), 'façades photographiées', round(time.time() - t), 's', flush=True)
