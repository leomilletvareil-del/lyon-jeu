"""Ce qui découle des dalles du laser : pour chaque secteur dont toutes les dalles sont là, du centre vers les bords, fait ce qui manque (arbres et hauteurs ; plus tard toits, immeubles nouveaux).
usage : suite.py [--duree 200]       code de sortie 3 = pas fini"""
import argparse, time, traceback
from commun import *
import dalles as DA
def pret(I, J, marge=24):
    """toutes les dalles du secteur (marge comprise) sont-elles réduites ?"""
    x0, z0 = origine(I, J); x0 -= marge + 1; z0 -= marge + 1; c = COTE + 2 * marge + 2; a0, a1 = int((x0 + OX) // 500) * 5, int((x0 + c + OX) // 500) * 5; b0, b1 = int((OY - z0 - c) // 500) * 5, int((OY - z0) // 500) * 5
    return all(f'{a}_{b}' not in DA.connues() or os.path.exists(DA.D + f'{a}_{b}.npz') for a in range(a0, a1 + 1, 5) for b in range(b0, b1 + 1, 5))
def etapes():
    import arbres; L = [('arbres', lambda I, J: os.path.exists(arbres.SA + f'{I}_{J}.npz') and os.path.exists(arbres.SH + f'{I}_{J}.npz'), arbres.fait)]
    if os.path.exists(ICI + '/toits.py'): import toits; L.append(('toits', toits.deja, toits.fait))
    if os.path.exists(ICI + '/neufs.py'): import neufs; L.append(('neufs', neufs.deja, neufs.fait))
    return L
def nettoie(E, marge=24):
    """efface les dalles réduites dont plus aucun secteur n'a besoin (le disque est petit) ; leur nom reste dans dalles/faites.txt"""
    F = set(fins()); n = 0
    for f in os.listdir(DA.D):
        if not f.endswith('.npz') or '.tmp' in f: continue
        x, z = DA.coin(f[:-4]); I, J = secteur(x - marge - 5, z - marge - 5); K, L = secteur(x + 504 + marge + 5, z + 504 + marge + 5)
        if all((i, j) not in F or all(d(i, j) for _, d, _ in E) for i in range(I, K + 1) for j in range(J, L + 1)): open(DA.D + 'faites.txt', 'a').write(f[:-4] + '\n'); os.remove(DA.D + f); n += 1
    if n: print(n, 'dalles réduites effacées', flush=True)
if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('--duree', type=float, default=200); q.add_argument('--un', action='store_true', help='deux étapes : une dizaine de secondes de processeur, sans passer par la file'); a = q.parse_args(); t0 = time.time(); faits = 0; echecs = set(); fe = LAS + 'echecs.json'
    if os.path.exists(fe): echecs = {tuple(e) for e in json.load(open(fe))}
    P = [s for s in fins() if pret(*s)]; E = etapes()
    if len(E) == 3: nettoie(E)
    for tour in (E[:1], E[1:]):                                             # les arbres d'abord (RUES les attend), puis secteur par secteur
        for (I, J), (nom, deja, fait) in ((s, e) for s in P for e in tour):
            if deja(I, J) or (nom, I, J) in echecs: continue
            if time.time() - t0 > a.duree: sys.exit(3)
            t = time.time()
            try: print(nom, f'{I}_{J}', fait(I, J), round(time.time() - t, 1), 's', flush=True)
            except Exception: traceback.print_exc(); echecs.add((nom, I, J)); ecrit_json(fe, sorted(echecs))
            faits += 1
            if a.un and faits > 1: sys.exit(3)
