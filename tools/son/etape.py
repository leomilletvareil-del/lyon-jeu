# Aiguillage d'un lot de la ferme des voix : python3 tools/son/etape.py <n>
import json, sys, importlib, time
C = json.load(open('tools/son/commande.json')); L = next(l for p in C['phases'] for l in p if str(l['n']) == sys.argv[1]); t = time.time()
mod, fn = L['faire'].split(':'); print('lot', json.dumps(L, ensure_ascii=False)[:600]); getattr(importlib.import_module(mod), fn)(L, C); print(f'fini en {time.time() - t:.0f} s')
