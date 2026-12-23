"""Contrôle au hasard : tire N points de rue du réseau (graine fixe), une prise de vue dans l'axe de la rue, à pied ou en voiture, à des heures variées. Rend les lots pour tools/ferme/images.sh.
   python3 tools/ferme/hasard.py 32 7 [vues par lot=2] [xmin,xmax,zmin,zmax]"""
import json, random, sys, math, re, unicodedata, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); N = int(sys.argv[1]); random.seed(int(sys.argv[2])); K = int(sys.argv[3]) if len(sys.argv) > 3 else 2
B = [float(v) for v in sys.argv[4].split(',')] if len(sys.argv) > 4 else [-1200, 1200, -2100, 820]
d = json.load(open(R + '/public/ville/reseau.json')); E = []; noms = d['names']
for e in d['e']:
    p = [v / 10 for v in e[-1]]; P = list(zip(p[::2], p[1::2])); L = sum(math.dist(a, b) for a, b in zip(P, P[1:]))
    if L > 30 and all(B[0] < x < B[1] and B[2] < z < B[3] for x, z in P): E.append((L, P, noms[e[4]] if isinstance(e[4], int) and 0 <= e[4] < len(noms) else '', e[2]))
A = ['apresmidi', 'matin', 'heuredoree', 'apresmidi', 'nuit', 'matin', 'pluie', 'apresmidi']; V = {}
for i, (L, P, nom, t) in enumerate(random.choices(E, weights=[e[0] for e in E], k=N)):
    s = random.uniform(.2, .8) * L; k = 0
    while k < len(P) - 2 and s > math.dist(P[k], P[k + 1]): s -= math.dist(P[k], P[k + 1]); k += 1
    a, b = P[k], P[k + 1]; m = math.dist(a, b) or 1; f = min(1, s / m); x, z = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f; u = random.choice((-1, 1)); dx, dz = (b[0] - a[0]) / m * u, (b[1] - a[1]) / m * u; pied = i % 2 == 0
    if pied: x += -dz * 2.5; z += dx * 2.5
    n = re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFKD', nom).encode('ascii', 'ignore').decode().lower()).strip('_')[:26] or 'rue'
    V[f'h{i:02d}_{n}'] = [round(x, 1), round(z, 1), round(x + dx * 60, 1), round(z + dz * 60, 1), pied, A[i % len(A)], None if pied else 'poursuite']
J = list(V); print(json.dumps([dict(vues=','.join(J[i:i + K]), js='Object.assign(window.__VUES, ' + json.dumps({k: V[k] for k in J[i:i + K]}) + '); 1') for i in range(0, len(J), K)], ensure_ascii=False))
