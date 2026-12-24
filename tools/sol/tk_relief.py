"""Pose les couches t et k (trottoirs) de eq_rues/tk/I_J.npz dans les paquets de relief, sans toucher aux altitudes, aux ponts ni à l'eau.
usage : tk_relief.py --vers <dossier> [I_J …]      écrit dans une copie (essai)
        tk_relief.py --publie [I_J …]              écrit dans public/ville/relief/ (dossier de l'équipe LASER : seulement avec l'accord du chef), après copie des originaux dans eq_rues/relief_avant/
        tk_relief.py --rend                        remet les originaux"""
import sys, os, glob, shutil
import numpy as np
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); import paquet
EQ = '/home/claude/raw/eq_rues/'; PUB = RAC + '/public/ville/relief/'; AV = EQ + 'relief_avant/'
def pose(n, vers):
    f, g = PUB + f'r_{n}.pk', EQ + f'tk/{n}.npz'
    if not (os.path.exists(f) and os.path.exists(g)): return None
    d, q = paquet.lit(f), np.load(g); m = d['meta']; c = (m['n'] - 1) * m['pas'] + 1
    if q['t'].shape != (c, c) or q['k'].shape != (m['n'], m['n']): return None
    if 't' in d and bytes(d['t']) == q['t'].tobytes() and bytes(d['k']) == q['k'].tobytes(): return False
    o = {'meta': (m, 'json'), 'h': (d['h'], 'bin.gz')}
    if 'p' in d: o['p'] = (d['p'], 'bin.gz')
    for k in d:
        if k not in ('meta', 'h', 'p', 't', 'k'): raise SystemExit(f'{n} : couche inconnue {k}, rien écrit')
    o.update(t=(q['t'], 'bin.gz'), k=(q['k'], 'bin.gz')); os.makedirs(vers, exist_ok=True); h = f'{vers}/r_{n}.pk'; paquet.ecrit(h + '.tmp', o); e = paquet.lit(h + '.tmp')
    assert e['meta'] == m and all(bytes(e[k]) == bytes(d[k]) for k in ('h', 'p') if k in d) and bytes(e['t']) == q['t'].tobytes() and bytes(e['k']) == q['k'].tobytes(), n      # relu avant de remplacer
    os.replace(h + '.tmp', h); return True
if __name__ == '__main__':
    A = sys.argv[1:]
    if '--rend' in A:
        for f in glob.glob(AV + 'r_*.pk'): shutil.copyfile(f, PUB + os.path.basename(f) + '.tmp'); os.replace(PUB + os.path.basename(f) + '.tmp', PUB + os.path.basename(f))
        print(len(glob.glob(AV + 'r_*.pk')), 'originaux remis'); sys.exit()
    publie = '--publie' in A; vers = PUB if publie else A[A.index('--vers') + 1] if '--vers' in A else sys.exit(__doc__); L = [a for a in A if '_' in a and a[-1].isdigit() and a != vers] or sorted(os.path.basename(f)[:-4] for f in glob.glob(EQ + 'tk/*.npz')); r = {}
    for n in L:
        if publie and os.path.exists(PUB + f'r_{n}.pk') and not os.path.exists(AV + f'r_{n}.pk'): os.makedirs(AV, exist_ok=True); shutil.copyfile(PUB + f'r_{n}.pk', AV + f'r_{n}.pk')
        r[n] = pose(n, vers)
    print(sum(v is True for v in r.values()), 'secteurs écrits', sum(v is False for v in r.values()), 'déjà à jour', [n for n, v in r.items() if v is None], 'sans relief ou de taille différente')
