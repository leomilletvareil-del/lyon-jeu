"""Tableau des captures : vitesse, virage, glissement après portage. usage : python3 inventaire.py cmu 069_06 069_12 …"""
import sys, glob, os; from recible import *
D = '/home/claude/raw/eq_gens/mvt/'; g = sys.argv[1]
for n in sys.argv[2:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(D + g + '/*.glb')):
    try: R = Reciblage(g, D + f'{g}/{n}.glb'); m = R.clip(ips=30)
    except Exception as e: print(n, 'ERREUR', e); continue
    t = m['t']; q = m['q'][:, 0]; k = 4; v = (t[2 * k:] - t[:-2 * k])[:, [0, 2]] * 30 / (2 * k); av = qrot(qmul(q, np.broadcast_to(qinv(GT[0]), q.shape)), np.array([0, 0, 1.])); cap = np.unwrap(np.arctan2(av[:, 0], av[:, 2])); w = np.degrees((cap[2 * k:] - cap[:-2 * k]) * 30 / (2 * k)); sp = np.hypot(v[:, 0], v[:, 1]); a = av[k:-k]; d = a[:, 0] * v[:, 0] + a[:, 2] * v[:, 1]; g1, g2 = glisse(m['q'], t, m['appui'], 30)
    print(f"{n} {len(t) / 30:5.1f}s v {np.percentile(sp, 10):.1f}/{np.median(sp):.1f}/{np.percentile(sp, 95):.1f} avant {np.median(d):+.1f} virage {np.percentile(w, 5):+4.0f}/{np.percentile(w, 95):+4.0f} °/s bassin {t[:, 1].min():.2f}-{t[:, 1].max():.2f} glisse {g1:.1f}/{g2:.1f} cm appui {m['appui'].mean():.2f}")
