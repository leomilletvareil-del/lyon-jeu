"""Tire n façades sur rue au hasard dans toute la ville traitée et en fait des planches à juger à l'œil (photo / lecture / image lointaine / image proche).
  python3 tools/facades/echantillon.py [n] [graine] [dossier de sortie] ["I,J;I,J"]"""
import sys, random
from synthese import *
from export import modeles
from voir import carte
n = int(sys.argv[1]) if len(sys.argv) > 1 else 60; g = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 1); out = sys.argv[3] if len(sys.argv) > 3 else EQ + 'pl/ech'
L = []; seuls = {tuple(map(int, s.split(','))) for s in sys.argv[4].split(';')} if len(sys.argv) > 4 else None
for s in liste():
    if seuls and s not in seuls: continue
    d = f'{F_}s_{s[0]}_{s[1]}/'
    if not os.path.isdir(d): continue
    faits = {x[:-4] for x in os.listdir(d)}
    for T in secteur(*s).values():
        for b in T:
            if b['id'] in faits: L += [(s, b, j) for j, f in enumerate(b['facades']) if f['cl'] == 'rue' and f['L'] > 5 and f['v1'] - f['v0'] > 7]
print(len(L), 'façades sur rue de plus de 5 m'); L = g.sample(L, n); D = {}; cases = []; et = {}
for i, (s, b, j) in enumerate(L):
    f = b['facades'][j]; d = f'{F_}s_{s[0]}_{s[1]}/'; Q = pickle.load(open(d + b['id'] + '.pkl', 'rb'))['F']; r = Q[j]
    if r['etat'] == 'illisible':
        if s not in D: B = [x for T in secteur(*s).values() for x in T if os.path.exists(d + x['id'] + '.pkl')]; D[s] = donneurs({x['id']: pickle.load(open(d + x['id'] + '.pkl', 'rb')) for x in B}, B)
        t = choisit(b, f, D[s] if len(D[s]) > 40 else D[s] + modeles()); r = compose(b, f, r, t, r['T'] if r['T'] is not None else teinte_sure(b, Q)) if t else r
    et[r['etat']] = et.get(r['etat'], 0) + 1; cases.append((f"{i} {f.get('rue')} {b['id']} {b['an']} {r['etat']} {r['vu']:.2f}", carte(b, f, r)))
print(et)
for k in range(0, n, 15): planche(cases[k:k + 15], f'{out}_{k // 15}.jpg', W=2000, H=320)
