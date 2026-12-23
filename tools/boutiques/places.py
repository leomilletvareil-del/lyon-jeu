"""Où l'on peut poser une terrasse ou un étalage : grille de 1 m, à partir des surfaces exactes de l'équipe rues (eq_rues/classes.pkl, lecture seule).
   tools/verrou.sh python3 tools/boutiques/places.py   -> public/assets/boutiques/places.pk   (0 rien, 1 trottoir, 2 rue piétonne ou place, 3 chaussée, 4 autre sol)"""
import os, sys, pickle, collections, numpy as np, cv2
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [RAC + '/tools/ville', RAC + '/tools/sol']; from paquet import ecrit
X0, Z0, NX, NZ = -1100, -2000, 2100, 2720; K = 2
CL = dict(trottoir=1, pieton=2, place=2, allee=2, marches=4, chaussee=3, cyclable=3, vert=4, talus=4, cour=4, eau=0, bati=0)
def rase(polys, v, im):
    for g in polys:
        for p in getattr(g, 'geoms', [g]):
            if p.is_empty or p.geom_type != 'Polygon': continue
            L = [np.round((np.array(r.coords)[:, :2] - [X0, Z0]) * K * 16 - 8).astype(np.int32) for r in (p.exterior, *p.interiors)]; x0, y0 = L[0].min(0) >> 4; x1, y1 = (L[0].max(0) >> 4) + 1; x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(NX * K, x1), min(NZ * K, y1)
            if x1 <= x0 or y1 <= y0: continue
            m = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillPoly(m, [a - [x0 * 16, y0 * 16] for a in L], 1, shift=4); im[y0:y1, x0:x1][m > 0] = v
if __name__ == '__main__':
    C = pickle.load(open('/home/claude/raw/eq_rues/classes.pkl', 'rb')); C = C if isinstance(C, list) else C['classes']; print(collections.Counter(c[0] for c in C)); im = np.zeros((NZ * K, NX * K), np.uint8)
    for c, m, g in C[::-1]: rase([g], CL.get(c, 4), im)
    a = np.stack([im[i::K, j::K] for i in range(K) for j in range(K)]); g = np.where((a == 3).any(0), 3, np.where((a == 0).any(0), 0, a.min(0))).astype(np.uint8); print(np.bincount(g.ravel()))
    os.makedirs(RAC + '/public/assets/boutiques', exist_ok=True); ecrit(RAC + '/public/assets/boutiques/places.pk', dict(meta=(dict(x0=X0, z0=Z0, nx=NX, nz=NZ), 'json'), g=(g, 'bin.gz'))); print(os.path.getsize(RAC + '/public/assets/boutiques/places.pk') // 1000, 'ko'); cv2.imwrite('/tmp/bq_places.png', cv2.resize(g * 60, None, fx=.5, fy=.5, interpolation=cv2.INTER_NEAREST))
