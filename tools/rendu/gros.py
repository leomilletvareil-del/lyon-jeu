"""Vue rapprochée de quelques matériaux (couleur | normale | rugosité) : python3 tools/rendu/gros.py sortie.jpg id id id…"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, acg
R = []
for i in sys.argv[2:]:
    c, n, r = acg.carte(i, 'Color'), acg.carte(i, 'NormalGL'), acg.carte(i, 'Roughness')
    r = np.zeros_like(c) if r is None else r
    l = [cv2.resize(x, (400, 400), interpolation=cv2.INTER_AREA) for x in (c, n)] + [c[:200, :200].repeat(2, 0).repeat(2, 1)]
    l = np.hstack(l); cv2.putText(l, f'{i} {c.shape} rug {r.mean():.0f}', (6, 20), 0, .6, (0, 0, 255), 2); R.append(l)
if len(R) % 2: R.append(np.zeros_like(R[0]))
cv2.imwrite(sys.argv[1], np.vstack([np.hstack(R[k:k + 2]) for k in range(0, len(R), 2)]), [1, 85])
