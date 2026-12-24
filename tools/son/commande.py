# Prépare une commande pour la ferme : python3 tools/son/commande.py ouvriers 60 | paquets | casting <voix…>      puis : tools/son/ferme.sh envoie <nom>
import json, sys, os
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'commande.json'); a = sys.argv[1:]
if a[0] == 'ouvriers': L = [[{'n': f'o{i:03d}', 'etape': 'vox', 'faire': 'voix.prod:ouvrier', 'garde': 'refs'} for i in range(int(a[1]))]]
elif a[0] == 'paquets': L = [[{'n': 'paquets', 'etape': 'paquets', 'faire': 'voix.paquets:lot'}]]
elif a[0] == 'casting': L = [[{'n': f'v{i}', 'etape': 'vox', 'faire': 'voix.prod:casting', 'moteur': 'vox', 'B': 4, 'graine': 11, 'voix': a[1:][i::max(1, len(a[1:]) // 10)]} for i in range(max(1, len(a[1:]) // 10))]]
json.dump({'phases': L}, open(P, 'w'), ensure_ascii=False); print([l['n'] for l in L[0]][:5], '…', len(L[0]), 'lots')
