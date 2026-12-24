"""Photo aérienne 2018 (drapée sur le modèle de terrain) remise à plat : sert à vérifier et à teinter le lointain.
-> /home/claude/raw/eq_rues/ortho_25.jpg (0,25 m par pixel, zone du sol)"""
import glob, cv2
import numpy as np
from commun import *
PX = 0.25; W, HH = int((X1 - X0) / PX), int((Z1 - Z0) / PX)
out = np.zeros((HH, W, 3), np.uint8); plein = np.zeros((HH, W), np.uint8)
for f in sorted(glob.glob(EQ + 'tin_?.npz')):
    d = np.load(f); T, U, K = d['t'], d['uv'], d['k']
    for k, nom in enumerate(d['tex']):
        m = (K == k) & np.isfinite(U).all((1, 2))
        if m.sum() < 3 or not nom: continue
        im = cv2.imread(str(nom)); 
        if im is None: print('illisible', nom); continue
        h, w = im.shape[:2]; p = T[m][:, :, [0, 2]].reshape(-1, 2).astype(float); u = U[m].reshape(-1, 2) * [w, -h] + [0, h]
        A = np.c_[p, np.ones(len(p))]; M, *_ = np.linalg.lstsq(A, u, rcond=None); err = np.abs(A @ M - u).max()
        # sortie(px) -> monde -> image
        b = [p[:, 0].min(), p[:, 0].max(), p[:, 1].min(), p[:, 1].max()]
        i0, i1 = max(0, int((b[0] - X0) / PX)), min(W, int((b[1] - X0) / PX) + 1); j0, j1 = max(0, int((b[2] - Z0) / PX)), min(HH, int((b[3] - Z0) / PX) + 1)
        if i1 <= i0 or j1 <= j0: continue
        S = np.array([[PX, 0, X0 + i0 * PX + PX / 2], [0, PX, Z0 + j0 * PX + PX / 2], [0, 0, 1]])
        N = (M.T @ S)
        ech = abs(np.linalg.det(N[:, :2])) ** .5
        src = cv2.GaussianBlur(im, (0, 0), ech * 0.45) if ech > 1.5 else im
        r = cv2.warpAffine(src, N, (i1 - i0, j1 - j0), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=(0, 0, 0))
        ok = (r.max(2) > 0) & (plein[j0:j1, i0:i1] == 0)
        out[j0:j1, i0:i1][ok] = r[ok]; plein[j0:j1, i0:i1][ok] = 1
        print(f[-5], os.path.basename(str(nom)), im.shape, 'écart', round(float(err), 2), 'px, éch', round(float(ech), 2))
cv2.imwrite(EQ + 'ortho_25.jpg', out, [1, 90]); print('couverture', plein.mean())
