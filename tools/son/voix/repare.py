# Rattrape un lot dont la fiche a été perdue (arrêt au moment d'écrire) : relit son journal, refait la fiche, l'inscrit dans resultats/voix-etat. Les enregistrements, eux, sont sur sa branche.
#   flock /tmp/lyon-ferme-git /home/claude/raw/eq_son/venv/bin/python tools/son/voix/repare.py prod-212715-o027
import sys, os, re, json, subprocess
import numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); sys.path.insert(0, 'tools/son')
from voix.prod import Partage, sign, bon, simple, reference
from voix.texte import fichiers, consigne, a_dire
from voix.distribution import voix_de
F = {x['cle']: (f, x) for f, l in fichiers().items() for x in l}
for lot in sys.argv[1:]:
    b = f'resultats/voix-{lot}'; subprocess.run(['git', 'fetch', '-q', '--depth', '1', 'origin', f'+refs/heads/{b}:refs/ferme/{b}'], check=True); n = lot.rsplit('-', 1)[1]
    t = subprocess.run(['git', 'show', f'refs/ferme/{b}:journal_{n}.txt'], capture_output=True, text=True).stdout; V = {q[2:-5] for q in subprocess.run(['git', 'ls-tree', '--name-only', f'refs/ferme/{b}', 'v/'], capture_output=True, text=True).stdout.split()}; subprocess.run(['git', 'update-ref', '-d', f'refs/ferme/{b}']); R = []
    for m in re.finditer(r'^(\S+) (BON|FAIBLE) (-?[\d.]+) (\{.*?\})', t, re.M):
        c = m[1]
        if c not in F or c not in V: continue
        f, x = F[c]; q = eval(m[4], {'np': np, 'nan': float('nan')}); q = {k: simple(v) if hasattr(v, 'item') else v for k, v in q.items()}; cs, i = consigne(f, x); k = voix_de(x); T = a_dire(x['texte'])
        r = dict(cle=c, voix=k, texte=T, consigne=cs, i=i, score=float(m[3]), fichier=f, sign=sign(x, f), lot=lot, repare=1, **q); r['ok'] = bon(r, T, i); R.append(r)
    def rend(d):
        p = f'{d}/fait/{lot}.json'; os.makedirs(f'{d}/fait', exist_ok=True)
        if os.path.exists(f'{d}/pris/{lot}.json'): os.remove(f'{d}/pris/{lot}.json')
        json.dump(R, open(p, 'w'), ensure_ascii=False, default=simple); return True
    print(lot, len(R), 'répliques retrouvées,', sum(r['ok'] for r in R), 'bonnes')
    if R: Partage('etat').ecrit(rend, f'répare {lot}')
