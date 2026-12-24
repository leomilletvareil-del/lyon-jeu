"""Mesure honnête : combien de commerces du jeu ont leur vraie devanture en photo, combien sont confirmés par l'enseigne lue, combien sont contredits.
  python3 tools/devantures/bilan.py [centre | I,J …]"""
import sys, os, re, json, gzip, glob, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from publie import SOR, lit_lots, R
CENTRE = [(i, j) for i in range(5) for j in range(6)]
def bilan(S):
    C = collections.Counter(); rues = collections.Counter(); px = 0
    for I, J in S:
        p = f'{SOR}d_{I}_{J}.pk'
        if not os.path.exists(p): continue
        C['secteurs'] += 1
        for b, L in lit_lots(p)['im'].items():
            for fa in L:
                C['façades avec lots'] += 1; ph = fa.get('photo') or []; C['façades en photo'] += bool(ph); C['façades vues par une photo'] += bool(fa.get('ph'))
                for l in fa['lots']:
                    if l['t'] != 'boutique': continue
                    C['locaux'] += 1; n = bool(l.get('nom')) and not l.get('ang'); C['commerces nommés'] += n; d = any(q['u0'] - .05 <= l['u0'] and l['u1'] <= q['u1'] + .05 for q in ph); C['locaux en vraie photo'] += d; C['commerces nommés en vraie photo'] += d and n
                    if not n: continue
                    C['enseigne lue : confirmés'] += bool(l.get('lu')); C['autre enseigne lue : contredits'] += bool(l.get('autre')) and not l.get('lu'); C['vus sans enseigne lisible'] += bool(fa.get('ph')) and not l.get('lu') and not l.get('autre')
        px += sum(os.path.getsize(f) for f in glob.glob(f'{SOR}[rb]_{I}_{J}_*.webp'))
    C['Mo de pages'] = round(px / 1e6, 1); return C
if __name__ == '__main__':
    a = sys.argv[1:]; S = [tuple(map(int, q.split(','))) for q in a if re.fullmatch(r'-?\d+,-?\d+', q)] or (CENTRE if 'centre' in a else sorted(tuple(map(int, re.match(r'.*d_(-?\d+)_(-?\d+)\.pk$', q).groups())) for q in glob.glob(SOR + 'd_*.pk')))
    for k, v in bilan(S).items(): print(f'{v:>8}  {k}')
