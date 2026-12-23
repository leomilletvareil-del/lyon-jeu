"""Planche de toutes les façades d'un monument (annexes comprises), même échelle, quadrillage 5 m : python3 planche.py <cle> [aire mini] [px par m] [n°,n°…] -> /tmp/v/pl_<cle>.jpg
Chaque vignette : n°, azimut, longueur, y0..y1, centre (x z), finesse de la photo (px/m), A = annexe, C = cour."""
import sys, os
from monument import *
import details
from fabrique import TOUT, NUM


def planche(cle, amin=30., e=8., choix=None, W=1900):
    _, genre, nom, fichier, ids = TOUT[NUM[cle]]; m = Monument(cle, nom, fichier, genre, ids, NUM[cle])
    V = []
    for i, f in enumerate(m.F):
        if (choix is None and f.aire < amin) or (choix is not None and i not in choix): continue
        im, k = f.photo(1 / e); im = im.copy(); im[k == 0] = (90, 0, 90)
        pas = 1 if e >= 25 else 5
        for u in np.arange(0, f.L, pas): x = int(u * e); cv2.line(im, (x, 0), (x, im.shape[0]), (0, 0, 255) if u % (5 * pas) == 0 else (0, 190, 0), 1); cv2.putText(im, f'{u:g}', (x + 2, 10), 0, .35, (0, 0, 255), 1)
        for v in np.arange(np.ceil(f.y0 / pas) * pas, f.y1, pas): y = int((f.y1 - v) * e); cv2.line(im, (0, y), (im.shape[1], y), (0, 0, 255) if v % (5 * pas) == 0 else (0, 190, 0), 1); cv2.putText(im, f'{v:g}', (2, y - 2), 0, .35, (0, 0, 255), 1)
        ann = (m.s.fid[f.idx] >= 100000).all(); t = f'{i} az{f.az:.0f} L{f.L:.1f} y{f.y0:.1f}..{f.y1:.1f}'; t2 = f'({f.centre[0]:.0f},{f.centre[2]:.0f}) {details.finesse(m, f):.0f}px/m{" A" if ann else ""}'
        w = max(im.shape[1], 150); c = np.full((im.shape[0] + 28, w + 6, 3), 255, np.uint8); c[28:28 + im.shape[0], :im.shape[1]] = im; cv2.putText(c, t, (1, 11), 0, .36, (0, 0, 0), 1); cv2.putText(c, t2, (1, 24), 0, .36, (0, 0, 160), 1); V.append(c)
    V.sort(key=lambda c: -c.shape[0]); L, x, li = [], 0, []
    for c in V:
        if x + c.shape[1] > W and li: L.append(li); li, x = [], 0
        li.append(c); x += c.shape[1]
    if li: L.append(li)
    R = []
    for li in L:
        h = max(c.shape[0] for c in li); w = max(W, sum(c.shape[1] for c in li)); r = np.full((h, w, 3), 230, np.uint8); x = 0
        for c in li: r[:c.shape[0], x:x + c.shape[1]] = c; x += c.shape[1]
        R.append(r)
    w = max(r.shape[1] for r in R); R = [cv2.copyMakeBorder(r, 0, 4, 0, w - r.shape[1], cv2.BORDER_CONSTANT, value=(230, 230, 230)) for r in R]
    out = np.vstack(R); cv2.imwrite(f'/tmp/v/pl_{cle}.jpg', out, [1, 86]); print(cle, len(V), 'façades', out.shape)


if __name__ == '__main__':
    a = sys.argv; planche(a[1], float(a[2]) if len(a) > 2 else 30., float(a[3]) if len(a) > 3 else 8., [int(x) for x in a[4].split(',')] if len(a) > 4 else None)
