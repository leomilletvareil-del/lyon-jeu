"""Planches de façades redressées avec un quadrillage en mètres : python3 voir.py <cle> [n°,n°…] -> /tmp/v/<cle>.jpg ; sans numéro, liste."""
import sys, os
from soupe import *; from maquette import *; from liste import *; from plans import *
cle = sys.argv[1]; tout = {**{k: v[1] for k, v in BATIMENTS.items()}, **{k: v[1] for k, v in OBJETS.items()}, **{k: v[1] for k, v in PONTS.items()}}
s = en_soupe(charge(REM + tout[cle] + '.pkl')); F = facades(s, float(os.environ.get('AMIN', 25)))
if len(sys.argv) < 3:
    for i, f in enumerate(F[:int(os.environ.get("N",24))]): print(i, f'az {f.az:.0f} L {f.L:.1f} y {f.y0:.1f}..{f.y1:.1f} aire {f.aire:.0f} centre {f.centre.round(0)[[0, 2]]} regs {len(f.reg)}')
else:
    for i in map(int, sys.argv[2].split(',')):
        f = F[i]; H = float(os.environ.get('H', 1100)); px = max((f.y1 - f.y0) / H, f.L / float(os.environ.get("W", 1900))); im, m = f.photo(px); im[m == 0] = (90, 0, 90)
        pas = 1 if px < .02 else 2 if px < .035 else 5
        for u in np.arange(0, f.L, pas):
            x = int(u / px); cv2.line(im, (x, 0), (x, im.shape[0]), (0, 0, 255) if u % (5 * pas) == 0 else (0, 200, 0), 1); cv2.putText(im, f'{u:g}', (x + 2, 12), 0, .4, (0, 0, 255), 1)
        for v in np.arange(np.ceil(f.y0 / pas) * pas, f.y1, pas):
            y = int((f.y1 - v) / px); cv2.line(im, (0, y), (im.shape[1], y), (0, 0, 255) if v % (5 * pas) == 0 else (0, 200, 0), 1); cv2.putText(im, f'{v:g}', (2, y - 2), 0, .4, (0, 0, 255), 1)
        cv2.imwrite(f'/tmp/v/{cle}_{i}.jpg', im, [1, 88]); print(i, im.shape, f'az {f.az:.0f}')
