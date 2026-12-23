"""Aperçu rapide d'un maillage par le processeur (numba), sans Chrome ni verrou : reflets de studio pour juger les surfaces."""
import numpy as np, numba as nb
from PIL import Image
@nb.njit(cache=True)
def _ras(X, F, W, H, zb, ib, ba):
    for t in range(len(F)):
        a, b, c = X[F[t, 0]], X[F[t, 1]], X[F[t, 2]]
        if a[2] <= 0.01 or b[2] <= 0.01 or c[2] <= 0.01: continue
        x0 = max(0, int(np.floor(min(a[0], b[0], c[0])))); x1 = min(W-1, int(np.ceil(max(a[0], b[0], c[0])))); y0 = max(0, int(np.floor(min(a[1], b[1], c[1])))); y1 = min(H-1, int(np.ceil(max(a[1], b[1], c[1]))))
        d = (b[1]-c[1])*(a[0]-c[0]) + (c[0]-b[0])*(a[1]-c[1])
        if abs(d) < 1e-9: continue
        for y in range(y0, y1+1):
            for x in range(x0, x1+1):
                u = ((b[1]-c[1])*(x-c[0]) + (c[0]-b[0])*(y-c[1]))/d; v = ((c[1]-a[1])*(x-c[0]) + (a[0]-c[0])*(y-c[1]))/d; w = 1-u-v
                if u < -1e-6 or v < -1e-6 or w < -1e-6: continue
                iz = u/a[2] + v/b[2] + w/c[2]
                if iz > zb[y, x]: zb[y, x] = iz; ib[y, x] = t; ba[y, x, 0] = u/a[2]/iz; ba[y, x, 1] = v/b[2]/iz
def rend(P, N, F, C, oeil, cible, fov=30, W=900, H=560, ss=2, rug=None, fond=(0.56, 0.6, 0.64)):
    """C : couleur par sommet (n,3) ; rug : brillance 0 (mat) à 1 (vernis) par sommet."""
    W *= ss; H *= ss; o = np.array(oeil, float); z = np.array(cible, float) - o; z /= np.linalg.norm(z); x = np.cross(z, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(x, z)
    V = P - o; c = np.stack([V @ x, V @ y, V @ z], 1); f = H/2/np.tan(np.radians(fov/2)); X = np.stack([W/2 + f*c[:, 0]/np.maximum(c[:, 2], 1e-6), H/2 - f*c[:, 1]/np.maximum(c[:, 2], 1e-6), c[:, 2]], 1)
    zb = np.zeros((H, W)); ib = np.full((H, W), -1, np.int64); ba = np.zeros((H, W, 2)); _ras(X, F.astype(np.int64), W, H, zb, ib, ba)
    m = ib >= 0; T = F[ib[m]]; u, v = ba[m][:, 0:1], ba[m][:, 1:2]; w = 1-u-v; it = lambda A: A[T[:, 0]]*u + A[T[:, 1]]*v + A[T[:, 2]]*w
    n = it(N); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); p = it(P); d = p - o; d /= np.linalg.norm(d, axis=1, keepdims=True); dos = (n*d).sum(1) > 0; n[dos] *= -1
    r = d - 2*(d*n).sum(1)[:, None]*n; col = it(C); g = it((np.ones(len(P)) if rug is None else rug)[:, None])[:, 0]
    # environnement : ciel dégradé, bandeau de lumière, horizon net, sol
    e = np.where(r[:, 1] > 0.02, 0.35 + 0.55*np.clip(1-r[:, 1], 0, 1), 0.12); e = np.where((r[:, 1] > 0.55) & (r[:, 1] < 0.8) & (np.abs(r[:, 0]) < 0.8), 1.6, e); e = np.where((r[:, 1] > 0.02) & (r[:, 1] < 0.12), 0.95, e)
    fr = 0.045 + 0.955*(1-np.clip(-(d*n).sum(1), 0, 1))**5; L = np.array([0.45, 0.75, 0.5]); L /= np.linalg.norm(L); dif = 0.35 + 0.35*n[:, 1:2] + 0.65*np.clip(n @ L, 0, 1)[:, None]
    I = np.empty((H, W, 3)); I[:] = fond; k = col*dif + (g*fr*e)[:, None]*1.4 + 0.0; I[m] = k; I = np.clip(I, 0, 1)**(1/2.2); I = I.reshape(H//ss, ss, W//ss, ss, 3).mean((1, 3))
    return Image.fromarray((I*255).astype(np.uint8))
def planche(P, N, F, C, vues, sortie, cols=2, W=900, H=560, rug=None, ss=2):
    I = [rend(P, N, F, C, *v[:2], fov=v[2] if len(v) > 2 else 30, W=W, H=H, rug=rug, ss=ss) for v in vues]; r = (len(I)+cols-1)//cols; O = Image.new('RGB', (W*cols, H*r))
    for i, k in enumerate(I): O.paste(k, (i % cols*W, i//cols*H))
    O.save(sortie, quality=90)
def vues(L=4.4, h=0.65, d=1.0):
    k = L*1.55*d; return [((k*0.62, 1.5, k*0.8), (0, h, 0), 30), ((k*0.62, 1.5, -k*0.8), (0, h, 0), 30), ((k*1.12, 0.9, 0), (0, h, 0), 30), ((0.0001, 1.0, k*1.0), (0, h, 0), 24), ((0.0001, 1.2, -k*1.0), (0, h, 0), 24), ((0.0, k*1.1, 0.001), (0, 0, 0), 34)]
