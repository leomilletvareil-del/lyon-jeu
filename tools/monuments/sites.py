"""Ruines à ciel ouvert maillées d'après le laser 2023 (sol à 0,5 m) et la photo aérienne 2023 : amphithéâtre des Trois-Gaules. Même méthode que theatres.py, sans gradins remontés."""
from theatres import *
from ortho import ortho
_p = lambda L, x0, z0, e: [(round(x0 + a * e, 2), round(z0 + b * e, 2)) for a, b in L]
LIEUX = {'amphitheatre_trois_gaules': dict(poly=_p([(136, 336), (240, 342), (412, 352), (416, 402), (447, 440), (449, 540), (446, 640), (408, 688), (386, 712), (250, 716), (112, 713), (46, 690), (6, 655), (6, 612), (66, 588), (136, 578), (150, 505), (166, 462), (122, 372)], -200, -1510, .16))}


def sans_poteaux(H, l=5, seuil=.9):
    """retire ce qui dépasse sans se prolonger dans aucune direction (poteaux, bornes, visiteurs) ; les murs, longs, restent"""
    h = H.astype(np.float32); d = np.eye(l, dtype=np.uint8); K = [np.ones((1, l), np.uint8), np.ones((l, 1), np.uint8), d, d[::-1].copy()]; o = np.max([cv2.morphologyEx(h, cv2.MORPH_OPEN, k) for k in K], 0); return np.where(h - o > seuil, o, h).astype(float)


def site_laser(m, cle, saut=.34, sable=((3, 22), 60)):
    P = Polygon(LIEUX[cle]['poly']); b = P.bounds; from dalles import fenetre; from scipy.ndimage import distance_transform_edt, median_filter
    m.taille = 4096; m.net = False; m.dens_mur = 18; m.k_eq = 0; m.cell = 512; m.err = (.03, .012); m.nuit = dict(bas=(1.0, .74, .44), haut=(1.0, .7, .42), force=.5)
    x0, z0 = int(np.floor(b[0] / 4) * 4) - 4, int(np.floor(b[1] / 4) * 4) - 4; cote = int(np.ceil((max(b[2] - x0, b[3] - z0) + 4) / 4) * 4); H = fenetre(x0, z0, cote, ('sol',))['sol'].astype(float); H[H < -32000] = np.nan; H /= 100; H = H[tuple(distance_transform_edt(np.isnan(H), return_distances=False, return_indices=True))]
    Hm = median_filter(H, 3); H = np.where(np.abs(H - Hm) > 1.2, Hm, H); H = sans_poteaux(H); lis = cv2.bilateralFilter(H.astype(np.float32), 5, .16, 1.0).astype(float); n = H.shape[0]; X, Z = np.meshgrid(x0 + np.arange(n) * .5, z0 + np.arange(n) * .5); M = contains_xy(P, X, Z)
    bord = distance_transform_edt(np.pad(M, 1))[1:-1, 1:-1] * .5; lis = lis + LEVE - (LEVE + .5) * np.clip(1.6 - bord, 0, 1.1) / 1.1; bx, bz = b[0] - 4, b[1] - 4; c_ = max(b[2] - bx, b[3] - bz) + 4
    a = cv2.imread(ortho(bx, bz, c_, .05)); lab = cv2.cvtColor(a.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); L = lab[..., 0]; om = (cv2.GaussianBlur(L, (0, 0), 1.2) < 34).astype(np.uint8); om = cv2.morphologyEx(om, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); w = cv2.GaussianBlur(om.astype(np.float32), (0, 0), 2.5); f = cv2.resize(om.astype(np.float32), None, fx=.1, fy=.1, interpolation=cv2.INTER_AREA)
    lp = cv2.resize(L, None, fx=.1, fy=.1, interpolation=cv2.INTER_AREA); g = lambda v, q, s_: cv2.resize(cv2.GaussianBlur(v * q, (0, 0), s_) / np.maximum(cv2.GaussianBlur(q, (0, 0), s_), .05), (L.shape[1], L.shape[0])); ref, lo = g(lp, 1 - f, 4.), g(lp, f, 1.2); lab[..., 0] = L * (1 + (np.clip(ref / np.maximum(lo, 6), 1, 3.) - 1) * w * .8); lab[..., 2] += 5 * w; a = (cv2.cvtColor(lab, cv2.COLOR_LAB2BGR).clip(0, 1) * 255).astype(np.uint8)
    T = enregistre(f'{cle}:photo', a); nat = nature(a); h = cv2.cvtColor(cv2.blur(a, (15, 15)), cv2.COLOR_BGR2HSV); nat[(h[..., 0] >= sable[0][0]) & (h[..., 0] <= sable[0][1]) & (h[..., 1] > sable[1]) & (h[..., 2] > 120)] = 2; e = a.shape[0] / c_; uv = lambda xz: np.stack([(xz[..., 0] - bx) * e, (xz[..., 1] - bz) * e], -1); appareil(m)
    D, Kd, W, Kw = ruines(lis, M, x0, z0, saut=saut); s = quads(D, uv(D[..., [0, 2]]), T, 'pierre', A=28.); inv = s.normales()[:, 1] < 0; s.P[inv] = s.P[inv][:, ::-1]; s.U[inv] = s.U[inv][:, ::-1]; u = uv(D.mean(1)[:, [0, 2]]).astype(int); q = np.repeat(nat[u[:, 1].clip(0, a.shape[0] - 1), u[:, 0].clip(0, a.shape[1] - 1)], 2); s.M[:] = np.choose(q, [IDM['moellon'], IDM['vegetal'], IDM['enduit']]); m.ajoute(s, L=2)
    ce = np.stack([x0 + Kw[:, 1] * .5, z0 + Kw[:, 0] * .5], 1); mi = W[:, :2].mean(1)[:, [0, 2]]; vers = ce - mi; vers /= np.maximum(np.linalg.norm(vers, axis=1, keepdims=True), 1e-6); ax_ = np.where(np.abs(vers[:, 1]) > np.abs(vers[:, 0]), 0, 1)
    L_ = W[..., [0, 2]][np.arange(len(W)), :, ax_]; dep = np.floor(L_.min(1) / 4.8) * 4.8; hb = np.floor((W[..., 1].min(1) + 40) / 4.2) * 4.2 - 40; U = np.stack([(L_ - dep[:, None]).clip(0, 5.55) * 100, (470 - (W[..., 1] - hb[:, None]) * 100).clip(1, 479)], -1)
    w = quads(W, U, m.ech['opus'], 'moellon', A=24.); de = np.repeat(-vers, 2, 0); inv = (w.normales()[:, [0, 2]] * de).sum(1) < 0; w.P[inv] = w.P[inv][:, ::-1]; w.U[inv] = w.U[inv][:, ::-1]; m.ajoute(w.prend(w.aires() > 1e-4), L=2); m.tri = (16000, 2000)


def amphitheatre_trois_gaules(m): site_laser(m, 'amphitheatre_trois_gaules')
