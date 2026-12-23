"""Les pieds et les roues sont-ils au niveau du sol dessiné ? Compare la hauteur de la physique (relief publié + trottoirs, formules de src/core/relief.js) à celle du maillage, en des milliers de points par secteur.
usage : pieds.py [--relief dossier] I_J …      sort : écart médian, 95 % et 99 % des écarts absolus (cm), part de points à plus de 6 cm, et les pires endroits"""
import sys, os
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI]; import apercu as A; import paquet
from plan import X0, Z0, C, EQ, polys
def physique(d, x, z):
    m = d['meta']; n, pas = m['n'], m['pas']; ox, oz = X0 + m['I'] * C, Z0 + m['J'] * C; h = np.frombuffer(d['h'], np.int16).reshape(n, n) * m['ech']; u, v = np.clip((x - ox) / pas, 0, n - 1.001), np.clip((z - oz) / pas, 0, n - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    y = (h[j, i] * (1 - a) + h[j, i + 1] * a) * (1 - b) + (h[j + 1, i] * (1 - a) + h[j + 1, i + 1] * a) * b; pont = np.zeros(len(x), bool)
    if 'p' in d:
        p = np.frombuffer(d['p'], np.int16).reshape(n, n); q = np.stack([p[j, i], p[j, i + 1], p[j + 1, i], p[j + 1, i + 1]]); pont = (q > -32768).any(0)
    if 't' in d:
        t = np.frombuffer(d['t'], np.int8).reshape(C + 1, C + 1); k = np.frombuffer(d['k'], np.uint8).reshape(n, n); s, r = np.clip(x - ox, 0, C - .001), np.clip(z - oz, 0, C - .001); i, j = s.astype(int), r.astype(int); a, b = s - i, r - j; g = ((t[j, i] * (1 - a) + t[j, i + 1] * a) * (1 - b) + (t[j + 1, i] * (1 - a) + t[j + 1, i + 1] * a) * b) * .02
        y = y + np.where(g > 0, k[(r / pas + .5).astype(int), (s / pas + .5).astype(int)] / 1000 * np.minimum(1, g / .08), 0)
    return y, pont
def secteur(n, rel):
    I, J = map(int, n.split('_')); pk = paquet.lit(A.D + f't_{n}.pk'); m = pk['meta']; d = paquet.lit(f'{rel}/r_{n}.pk'); g = np.random.default_rng(3); X, Y, Z_ = [], [], []
    for k, t in m['t'].items():
        if not t[0]: continue
        i, j = map(int, k.split('_')); o = A.tuile(m, pk[k + '_0'], t[0], i, j)['nappe']; P = o['P']; T = o['I'] if 'I' in o else o['tri']; a = P[T]; b1, b2 = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; s = np.abs(b1[:, 0] * b2[:, 2] - b1[:, 2] * b2[:, 0]); c = g.choice(len(T), 1500, p=s / s.sum()); u, v = g.random(1500), g.random(1500); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; q = a[c, 0] + (a[c, 1] - a[c, 0]) * u[:, None] + (a[c, 2] - a[c, 0]) * v[:, None]; X.append(q[:, 0]); Y.append(q[:, 1]); Z_.append(q[:, 2])
    x, y, z = map(np.concatenate, (X, Y, Z_)); h, pont = physique(d, x, z); e = (h - y) * 100; ok = ~pont & (y > -5.5); e, x, z = e[ok], x[ok], z[ok]; a = np.abs(e); w = np.argsort(-a); L = []
    for i in w:
        if all(np.hypot(x[i] - p, z[i] - q) > 25 for p, q, _ in L): L.append((x[i], z[i], e[i]))
        if len(L) == 5: break
    print(f'{n} {len(e)} points : médiane {np.median(e):+.1f} cm, 95 % sous {np.percentile(a, 95):.1f}, 99 % sous {np.percentile(a, 99):.1f}, {100 * (a > 6).mean():.1f} % à plus de 6 cm ; pires', ' '.join(f'({p:.0f},{q:.0f}) {r:+.0f}' for p, q, r in L), flush=True)
if __name__ == '__main__':
    a = sys.argv[1:]; rel = a[a.index('--relief') + 1] if '--relief' in a else A.RAC + '/public/ville/relief'; L = [q for q in a if q[-1].isdigit() and '/' not in q and '_' in q]
    for n in L: secteur(n, rel)
