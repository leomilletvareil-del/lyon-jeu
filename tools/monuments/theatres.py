"""Théâtres romains de Fourvière. Volumes : laser 2023 de la Métropole (sol à 0,5 m) ; couleurs : photo aérienne 2023 à 5 cm.
Les ruines sont maillées à arêtes vives (murs verticaux) ; les gradins remontés au XXe siècle, l'orchestre et ses marbres sont redessinés d'après les rayons mesurés sur la photo."""
from outils import *
sys.path.insert(0, os.path.join(JEU, 'tools/laser'))
LEVE = .25      # hauteur ajoutée partout : le relief du jeu, au pas de 2 m, reste dessous
ORTHO = '/home/claude/raw/eq_rues/ortho/18415_51745.jpg'; OX0, OZ0 = 1841500 - 1842511.1137, -(5175000 - 5174721.0176)
SITES = {
    'theatre_antique': dict(poly=[(-938.4, -246.6), (-948.5, -250.4), (-960.4, -248.8), (-968.7, -246.6), (-976.5, -243.6), (-983, -238.2), (-991, -231.1), (-998, -223), (-1003, -213.2), (-1005, -203.7), (-1004.6, -190.6), (-1002.4, -179.3), (-999.2, -171), (-997, -162.6), (-993.9, -154.9), (-984.4, -147), (-974.7, -142.8), (-966.9, -141.4), (-960.4, -144), (-941.9, -139), (-919, -150), (-901, -227), (-930, -245)],
                            c=(-952.114, -193.003), r=[14.82 + .7235 * k for k in range(27)], h=[92.30 + .4775 * k for k in range(27)], a=(196, 351), escaliers=(218, 246, 273.5, 301, 328), orchestre=91.70, r_orch=12.35, axe=273.5, scene=(93.0, [(-950.6, -206.6), (-930.2, -200.2), (-936.8, -175.6), (-957.4, -180.6)]),
                            repeint=[(-937, -248), (-942.4, -233), (-951.4, -203.5), (-958.4, -176), (-966.4, -140), (-941, -137), (-917.5, -149), (-915, -186), (-905.5, -226), (-928, -247)], modele=(-912.5, -207, 4.5)),
    'odeon_antique': dict(poly=[(-972, -114.5), (-965.5, -114), (-957.5, -112.5), (-952.5, -121), (-946.5, -123), (-928.5, -120.5), (-926.5, -115), (-928.5, -107), (-936, -93), (-937.5, -84), (-939, -66), (-945.5, -55), (-952, -48.5), (-963, -47), (-975, -48.5), (-985, -53.5), (-992.5, -61), (-996.6, -70), (-997, -82), (-994.5, -93.5), (-989.5, -101), (-981, -108)],
                          c=(-955.031, -75.068), r=[11.01 + .761 * k for k in range(16)], h=[91.62 + .3835 * k for k in range(16)], a=(203, 352), escaliers=(231, 259, 288, 316), orchestre=91.22, r_orch=6.45, axe=274, coupe=((-941.2, -96), (-946.6, -51), 89.05, 84.2, 9.), scene=(92.0, [(-949.6, -96.2), (-942.6, -95.4), (-948, -51.6), (-955.4, -52.4)])),
}


@njit(cache=True)
def _amas(H, M, T):
    """à chaque coin (entre 4 mesures) : hauteur moyenne des mesures du même niveau que chacune ; NaN hors masque"""
    nz, nx = H.shape; O = np.full((nz + 1, nx + 1, 4), np.nan); N = np.zeros((nz + 1, nx + 1), np.int64)
    for j in range(nz + 1):
        for i in range(nx + 1):
            v = np.full(4, np.nan)
            for q in range(4):
                a, b = i - 1 + (q & 1), j - 1 + (q >> 1)
                if 0 <= a < nx and 0 <= b < nz and M[b, a]: v[q] = H[b, a]
            k = np.argsort(v); g = 0
            while g < 4 and not np.isnan(v[k[g]]):
                e = g; s = v[k[g]]
                while e + 1 < 4 and not np.isnan(v[k[e + 1]]) and v[k[e + 1]] - v[k[e]] < T: e += 1; s += v[k[e]]
                for q in range(g, e + 1): O[j, i, k[q]] = s / (e - g + 1)
                N[j, i] += 1; g = e + 1
    return O, N


def ruines(H, M, x0, z0, pas=.5, saut=.38, tours=10):
    """grille de hauteurs -> (dessus : quads (n,4,3) et cases, murs : quads (n,4,3) et cases du dessus)"""
    O, N = _amas(H, M, saut); nz, nx = H.shape; X = np.stack(np.meshgrid(x0 + (np.arange(nx + 1) - .5) * pas, z0 + (np.arange(nz + 1) - .5) * pas), -1); X0 = X.copy(); mur = N > 1
    # côtés verticaux entre cases voisines de niveaux différents
    cv = np.zeros((nz, nx + 1), bool); ch = np.zeros((nz + 1, nx), bool)
    a, b = H[:, :-1], H[:, 1:]; cv[:, 1:-1] = M[:, :-1] & M[:, 1:] & (np.abs(a - b) >= saut); a, b = H[:-1], H[1:]; ch[1:-1] = M[:-1] & M[1:] & (np.abs(a - b) >= saut)
    for _ in range(tours):                                              # les marches d'escalier des murs obliques deviennent des droites
        S = np.zeros_like(X); C = np.zeros(X.shape[:2])
        S[:-1][cv] += X[1:][cv]; C[:-1][cv] += 1; S[1:][cv] += X[:-1][cv]; C[1:][cv] += 1; S[:, :-1][ch] += X[:, 1:][ch]; C[:, :-1][ch] += 1; S[:, 1:][ch] += X[:, :-1][ch]; C[:, 1:][ch] += 1
        k = C >= 2; Y = X.copy(); Y[k] = X[k] * .35 + S[k] / C[k][:, None] * .65; X = X0 + np.clip(Y - X0, -.27 * pas / .5, .27 * pas / .5)
    J, I = np.nonzero(M); q = lambda dj, di, c: np.concatenate([X[J + dj, I + di][:, :1], O[J + dj, I + di, c][:, None], X[J + dj, I + di][:, 1:]], 1)
    dessus = np.stack([q(0, 0, 3), q(1, 0, 1), q(1, 1, 0), q(0, 1, 2)], 1); W, K = [], []
    def cote(J, I, A, B, c1, c2):                                       # A haute, B basse ; c1, c2 : (dj, di, rang de A, rang de B)
        P = lambda c, r: np.concatenate([X[c[0], c[1]][:, :1], O[c[0], c[1], r][:, None], X[c[0], c[1]][:, 1:]], 1); return np.stack([P(c1, c1[2]), P(c2, c2[2]), P(c2, c2[3]), P(c1, c1[3])], 1)
    j, i = np.nonzero(cv); W.append(cote(j, i, 0, 0, (j, i, 2, 3), (j + 1, i, 0, 1))); K.append(np.where(H[j, i - 1] > H[j, np.minimum(i, nx - 1)], i - 1, i)); JJ = [j]
    j, i = np.nonzero(ch); W.append(cote(j, i, 0, 0, (j, i, 1, 3), (j, i + 1, 0, 2))); K.append(i); JJ.append(np.where(H[j - 1, i] > H[np.minimum(j, nz - 1), i], j - 1, j))
    return dessus, np.stack([J, I], 1), np.concatenate(W), np.stack([np.concatenate(JJ), np.concatenate(K)], 1)


def quads(Q, U, T, mat, **k):
    """(n,4,3), (n,4,2) -> Soupe tournée vers le haut ou vers le vide"""
    P = Q[:, [[0, 1, 2], [0, 2, 3]]].reshape(-1, 3, 3); V = U[:, [[0, 1, 2], [0, 2, 3]]].reshape(-1, 3, 2); s = Soupe(P, V, T, mat, O=1, **k); return s


def photo_sol(nom, b, marge=6):
    """morceau de la photo aérienne, ombres adoucies ; -> image, coin (x, z)"""
    im = cv2.imread(ORTHO); x0, z0, x1, z1 = b[0] - marge, b[1] - marge, b[2] + marge, b[3] + marge; a = im[int((z0 - OZ0) * 20):int((z1 - OZ0) * 20), int((x0 - OX0) * 20):int((x1 - OX0) * 20)].copy(); del im
    lab = cv2.cvtColor(a.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); L = lab[..., 0]; g = cv2.GaussianBlur(L, (0, 0), 1.2); om = (g < 33).astype(np.uint8); om = cv2.morphologyEx(om, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); w = cv2.GaussianBlur(om.astype(np.float32), (0, 0), 2.5)   # ombres portées des murs : remontées et réchauffées
    ref = cv2.GaussianBlur(np.where(om > 0, 0, L), (0, 0), 40) / np.maximum(cv2.GaussianBlur((om == 0).astype(np.float32), (0, 0), 40), .05); lo = cv2.GaussianBlur(np.where(om > 0, L, 0), (0, 0), 12) / np.maximum(cv2.GaussianBlur(om.astype(np.float32), (0, 0), 12), .05)
    lab[..., 0] = L * (1 + (np.clip(ref / np.maximum(lo, 6), 1, 3.2) - 1) * w * .82); lab[..., 2] += 5 * w; r = (cv2.cvtColor(lab, cv2.COLOR_LAB2BGR).clip(0, 1) * 255).astype(np.uint8); return r, (x0, z0)


def repeint(im, coin, poly_, modele):
    """zone encombrée le jour de la photo (scène démontable, camions) : remplacée par le gravier voisin, assemblé par morceaux"""
    bx, bz = coin; x, z, c = modele; e = 20; n = int(c * e); u, v = int((x - bx) * e), int((z - bz) * e); mo = im[v:v + n, u:u + n].astype(np.float32); mo = mo - cv2.GaussianBlur(mo, (0, 0), 14) + np.median(mo.reshape(-1, 3), 0); H, W = im.shape[:2]; r = np.random.default_rng(4); out = np.zeros((H, W, 3), np.float32); pw = np.zeros((H, W, 1), np.float32); f = np.outer(np.hanning(n + 2)[1:-1], np.hanning(n + 2)[1:-1])[..., None].astype(np.float32) + 1e-3
    K = np.zeros((H, W), np.uint8); cv2.fillPoly(K, [np.array([[(a - bx) * e, (b - bz) * e] for a, b in poly_], np.int32)], 255); y0, x0, y1, x1 = np.nonzero(K.any(1))[0][0], np.nonzero(K.any(0))[0][0], np.nonzero(K.any(1))[0][-1], np.nonzero(K.any(0))[0][-1]
    for y in range(max(0, y0 - n), min(H - n, y1), n // 2):
        for xx in range(max(0, x0 - n), min(W - n, x1), n // 2): p = np.rot90(mo, r.integers(4)); p = p[:, ::-1] if r.random() < .5 else p; out[y:y + n, xx:xx + n] += p * f; pw[y:y + n, xx:xx + n] += f
    out = out / np.maximum(pw, 1e-6); g = cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 60) * 420; h = cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 25); h = np.clip((h / h.std() - 1.25) * 2, 0, 1)[..., None] * .7; out = (out + g[..., None]) * (1 - h) + np.array([70, 116, 108], np.float32) * (1 + (out.mean(-1, keepdims=True) - 150) / 220) * h
    k = cv2.GaussianBlur(K.astype(np.float32) / 255, (0, 0), 6)[..., None]; return (im * (1 - k) + out * k).clip(0, 255).astype(np.uint8)


def nature(a):
    """matière d'après la couleur : 0 pierre, 1 herbe, 2 gravier"""
    h = cv2.cvtColor(cv2.blur(a, (9, 9)), cv2.COLOR_BGR2HSV).astype(int); herbe = (h[..., 0] > 24) & (h[..., 0] < 88) & (h[..., 1] > 58); return np.where(herbe, 1, 0).astype(np.uint8)


def marbre_odeon(m):
    """dallage de marbres de l'orchestre de l'odéon, 10 m x 13 m, 60 px/m ; u vers le public, v le long de la scène. Dessin d'après la photo, simplifié."""
    e = 60; H, W = 13 * e, 10 * e; r = np.random.default_rng(7); a = np.zeros((H, W, 3), np.float32); a[:] = (196, 214, 226)
    veine = lambda s, c: cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), s) * s * c
    def pose(u0, v0, u1, v1, c, g=6, bord=True):
        x0, x1, y0, y1 = int(u0 * e), int(u1 * e), int((v0 + 6.5) * e), int((v1 + 6.5) * e); a[y0:y1, x0:x1] = c; a[y0:y1, x0:x1] += (veine(5, g) + veine(1, g * .5))[y0:y1, x0:x1, None]
        if bord: cv2.rectangle(a, (x0, y0), (x1 - 1, y1 - 1), (206, 222, 230), 3)
    ROSE, GRIS, PORPHYRE, VERT, BLANC, BRECHE = (176, 196, 226), (178, 184, 190), (108, 92, 112), (150, 172, 164), (222, 228, 230), (186, 204, 222)
    pose(0, -6.5, 10, 6.5, BRECHE, 9, False)
    for s in (1, -1):
        q = lambda v0, v1: (min(s * v0, s * v1), max(s * v0, s * v1))
        for u0, u1, v0, v1, c in ((1.0, 2.5, 3.0, 5.0, ROSE), (1.0, 2.5, 2.1, 2.95, PORPHYRE), (2.6, 4.5, 2.4, 3.5, VERT), (2.6, 4.0, 3.6, 5.2, BLANC), (.9, 2.3, .95, 2.0, GRIS), (2.4, 3.7, .75, 2.3, ROSE), (3.8, 5.0, 1.55, 2.3, ROSE), (5.1, 6.3, .7, 1.75, PORPHYRE), (3.8, 5.0, .55, 1.4, None), (5.1, 6.3, 1.85, 2.45, None)):
            a0, b0 = q(v0, v1)
            if c is not None: pose(u0, a0, u1, b0, c); continue
            pose(u0, a0, u1, b0, (92, 96, 92)); x, y, w, h = (u0 + u1) / 2 * e, ((a0 + b0) / 2 + 6.5) * e, (u1 - u0) / 2 * e * .86, (b0 - a0) / 2 * e * .86; cv2.fillConvexPoly(a, np.array([[x - w, y], [x, y - h], [x + w, y], [x, y + h]]).astype(np.int32), BLANC)
        cv2.circle(a, (int(3.3 * e), int((s * 4.4 + 6.5) * e)), int(.3 * e), (112, 126, 120), -1, cv2.LINE_AA)
    pose(3.8, -.52, 5.0, .52, PORPHYRE); pose(.95, -.9, 2.25, .9, PORPHYRE); pose(5.1, -.65, 6.3, .65, (170, 192, 208)); cv2.circle(a, (int(5.7 * e), int(6.5 * e)), int(.5 * e), (128, 146, 138), -1, cv2.LINE_AA); pose(2.4, -.7, 3.7, .7, (170, 192, 208)); cv2.circle(a, (int(3.05 * e), int(6.5 * e)), int(.5 * e), (128, 146, 138), -1, cv2.LINE_AA)
    a += veine(2, 3)[..., None]; m.ech['marbre'] = enregistre(f'{m.cle}:marbre', a.clip(0, 255).astype(np.uint8)); return e, W, H


def marbre_grand(m):
    """orchestre du grand théâtre : granit gris et cipolin en bandes, dalles roses ; 26 m x 13 m, 40 px/m"""
    e = 40; W, H = 14 * e, 26 * e; r = np.random.default_rng(3); a = np.zeros((H, W, 3), np.float32); v = cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 3) * 16
    for y in range(0, H, int(1.15 * e)):
        x = -int(r.uniform(0, 1) * e)
        while x < W: w = int(r.uniform(.8, 1.7) * e); c = np.array([(150, 158, 168), (138, 146, 158), (158, 166, 176), (148, 160, 178)][r.integers(4)], float) * r.uniform(.93, 1.06); a[y:y + int(1.15 * e), max(x, 0):max(x + w, 0)] = c; cv2.line(a, (x, y), (x, y + int(1.15 * e)), (96, 102, 108), 1); x += w
        cv2.line(a, (0, y), (W, y), (96, 102, 108), 1)
    for u0, v0, u1, v1, c in ((4.2, -11, 5.2, 11, (176, 184, 178)), (0, -3.4, 4.2, -2.6, (176, 184, 178)), (0, 2.6, 4.2, 3.4, (176, 184, 178)), (.6, -2.3, 3.8, 2.3, (128, 136, 146)), (1.0, 4.0, 3.6, 7.2, (150, 164, 186)), (1.0, -7.2, 3.6, -4.0, (150, 164, 186)), (5.6, -1.4, 7.4, 1.4, (186, 196, 200))): cv2.rectangle(a, (int(u0 * e), int((v0 + 13) * e)), (int(u1 * e), int((v1 + 13) * e)), c, -1); cv2.rectangle(a, (int(u0 * e), int((v0 + 13) * e)), (int(u1 * e), int((v1 + 13) * e)), (104, 110, 116), 1)
    a += v[..., None]; m.ech['marbre'] = enregistre(f'{m.cle}:marbre', a.clip(0, 255).astype(np.uint8)); return e, W, H


def appareil(m):
    """petit appareil romain (moellons par lits de 10 cm, chaînes de brique) et dalles de gradins, 100 px/m"""
    r = np.random.default_rng(11); H, W = 480, 560; a = np.zeros((H, W, 3), np.float32); a[:] = (128, 142, 152); y = 0; k = 0
    while y < H:
        brique = (y % 240) < 14; h = 7 if brique else int(r.integers(9, 13)); x = -int(r.integers(0, 14))
        while x < W:
            w = int(r.integers(22, 34)) if brique else int(r.integers(11, 21)); c = np.array((104, 122, 160) if brique else [(136, 156, 170), (122, 138, 150), (150, 170, 184), (116, 136, 156), (142, 154, 160)][r.integers(5)], np.float32) * r.uniform(.84, 1.12); cv2.rectangle(a, (x + 1, y + 1), (x + w - 2, y + h - 2), tuple(float(v) for v in c), -1); x += w
        y += h; k += 1
    n = cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.0) * 9 + cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 26) * 330; a = cv2.GaussianBlur(a, (0, 0), .7) + n[..., None]; m.ech['opus'] = enregistre(f'{m.cle}:opus', a.clip(0, 255).astype(np.uint8))
    H, W = 120, 900; a = np.zeros((H, W, 3), np.float32); x = 0                                      # 45 cm de contremarche puis 75 cm d'assise
    while x < W:
        w = int(r.integers(70, 150)); c = np.array([(158, 172, 184), (146, 160, 172), (166, 182, 196), (150, 160, 166)][r.integers(4)], np.float32) * r.uniform(.9, 1.06); a[:, x:x + w] = c; cv2.line(a, (x, 0), (x, H), (88, 98, 108), 2); x += w
    n = cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.1) * 9 + cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 9) * 60; a += n[..., None]; a[38:46] *= .86; a[46:50] *= 1.08; a[-7:] *= .72; m.ech['gradin'] = enregistre(f'{m.cle}:gradin', a.clip(0, 255).astype(np.uint8))
    H, W = 256, 512; a = np.zeros((H, W, 3), np.float32)                                            # plancher de scène
    for i in range(0, H, 5): a[i:i + 5] = np.array((132, 150, 164), np.float32) * r.uniform(.82, 1.12); a[i:i + 1] *= .5
    a += (cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), sigmaX=14, sigmaY=.6) * 26)[..., None]; m.ech['plancher'] = enregistre(f'{m.cle}:plancher', a.clip(0, 255).astype(np.uint8))


def theatre(m, cle):
    S = SITES[cle]; P = Polygon(S['poly']); b = P.bounds; c = np.array(S['c']); from dalles import fenetre
    m.taille = 4096 if cle == 'theatre_antique' else 2048; m.dens_mur = 17; m.k_eq = 0; m.cell = 512; m.err = (.03, .012); m.nuit = dict(bas=(1.0, .74, .44), haut=(1.0, .7, .42), force=.55); m.sans_collision = []
    m.uni('dalle', (176, 168, 156), 6)
    # --- hauteurs mesurées
    x0, z0 = int(np.floor(b[0] / 4) * 4) - 4, int(np.floor(b[1] / 4) * 4) - 4; cote = int(np.ceil((max(b[2] - x0, b[3] - z0) + 4) / 4) * 4); H = fenetre(x0, z0, cote, ('sol',))['sol'].astype(float); H[H < -32000] = np.nan; H /= 100
    from scipy.ndimage import distance_transform_edt, median_filter
    vide = np.isnan(H); loin = distance_transform_edt(vide) * .5 > 1.0; H = H[tuple(distance_transform_edt(vide, return_distances=False, return_indices=True))]
    if 'coupe' in S: n_ = H.shape[0]; X_, Z_ = np.meshgrid(x0 + np.arange(n_) * .5, z0 + np.arange(n_) * .5); (xa, za), (xb, zb), ouest, est, bande = S['coupe']; co = (xb - xa) * (Z_ - za) - (zb - za) * (X_ - xa); dd = co / np.hypot(xb - xa, zb - za); pres = (np.abs(dd) < bande) & (Z_ > min(za, zb)) & (Z_ < max(za, zb)) & (loin | (np.abs(H - ouest) > .6) & (np.abs(H - est) > .6) | loin); H = np.where(loin & (np.abs(dd) < bande), np.where(dd > 0, ouest, est), H)
    Hm = median_filter(H, 3); H = np.where(np.abs(H - Hm) > 1.2, Hm, H)
    lis = cv2.bilateralFilter(H.astype(np.float32), 5, .16, 1.0).astype(float); n = H.shape[0]; X, Z = np.meshgrid(x0 + np.arange(n) * .5, z0 + np.arange(n) * .5); R = np.hypot(X - c[0], Z - c[1]); A = np.degrees(np.arctan2(X - c[0], -(Z - c[1]))) % 360
    M = contains_xy(P, X, Z); ax = np.radians(S['axe']); dir_ = np.array([np.sin(ax), -np.cos(ax)]); av = (X - c[0]) * dir_[0] + (Z - c[1]) * dir_[1]                                        # > 0 : côté public
    # --- gradins remontés : la zone est retirée des ruines
    r0, r1 = S['r'][0], S['r'][-1] + (S['r'][1] - S['r'][0]); a0, a1 = S['a']; orch = (R < r0 - .55) & (av > -1.0); grad = (R > r0 - .6) & (R < r1 - .2) & (A > a0) & (A < a1); attendu = np.interp(R, S['r'], S['h']); grad &= np.abs(lis - attendu) < 1.1
    grad = cv2.morphologyEx(cv2.morphologyEx(grad.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)) > 0; appareil(m)
    # au-dessus du sol du jeu (2 m de pas), qui passe dessous ; le bord du site plonge sous ce sol
    lis = lis + LEVE; bord = distance_transform_edt(np.pad(M, 1))[1:-1, 1:-1] * .5; lis = lis - (LEVE + .5) * np.clip(1.6 - bord, 0, 1.1) / 1.1; coeur = cv2.erode(grad.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; lis = np.where(grad & ~coeur, np.minimum(lis, attendu - .25), lis); grad_vu, grad = grad, coeur
    if 'scene' in S: sc = contains_xy(Polygon(S['scene'][1]).buffer(.4), X, Z); lis = np.where(sc, np.minimum(lis, S['scene'][0] - .5), lis)
    im, (bx, bz) = photo_sol(cle, b); im = repeint(im, (bx, bz), S['repeint'], S['modele']) if 'repeint' in S else im; T = enregistre(f'{cle}:photo', im); nat = nature(im); uv = lambda xz: np.stack([(xz[..., 0] - bx) * 20, (xz[..., 1] - bz) * 20], -1)
    D, Kd, W, Kw = ruines(lis, M & ~grad & ~orch, x0, z0)
    def mat_de(p): u = uv(p).astype(int); return nat[u[:, 1].clip(0, nat.shape[0] - 1), u[:, 0].clip(0, nat.shape[1] - 1)]
    s = quads(D, uv(D[..., [0, 2]]), T, 'pierre', A=28.); inv = s.normales()[:, 1] < 0; s.P[inv] = s.P[inv][:, ::-1]; s.U[inv] = s.U[inv][:, ::-1]; q = np.repeat(mat_de(D.mean(1)[:, [0, 2]]), 2); s.M[:] = np.where(q == 1, IDM['vegetal'], IDM['moellon'])
    # murs : la photo du bord du dessus, prise de plus en plus loin vers l'intérieur
    ce = np.stack([x0 + Kw[:, 1] * .5, z0 + Kw[:, 0] * .5], 1); mi = W[:, :2].mean(1)[:, [0, 2]]; vers = ce - mi; vers /= np.maximum(np.linalg.norm(vers, axis=1, keepdims=True), 1e-6); tg = np.stack([-vers[:, 1], vers[:, 0]], 1); ax_ = np.where(np.abs(tg[:, :1]) > np.abs(tg[:, 1:]), 0, 1).reshape(-1)
    L = W[..., [0, 2]][np.arange(len(W)), :, ax_]; dep = np.floor(L.min(1) / 4.8) * 4.8; hb = np.floor((W[..., 1].min(1) - 60) / 4.2) * 4.2 + 60; U = np.stack([(L - dep[:, None]).clip(0, 5.55) * 100, (470 - (W[..., 1] - hb[:, None]) * 100).clip(1, 479)], -1)
    w = quads(W, U, m.ech['opus'], 'moellon', A=24.); dehors = np.repeat(-vers, 2, 0); inv = (w.normales()[:, [0, 2]] * dehors).sum(1) < 0; w.P[inv] = w.P[inv][:, ::-1]; w.U[inv] = w.U[inv][:, ::-1]; ok = w.aires() > 1e-4; m.ajoute(s, L=2); m.ajoute(w.prend(ok), L=2)
    # --- gradins : marches exactes de près, cône de loin
    ang = np.arange(a0, a1 + .1, 2.); pol = lambda r, a, y: np.stack([c[0] + r * np.sin(np.radians(a)), np.broadcast_to(y, np.shape(a)), c[1] - r * np.cos(np.radians(a))], -1); dr = S['r'][1] - S['r'][0]; dh = S['h'][1] - S['h'][0]
    def dans(r, a): p = pol(r, a, 0.); i, j = np.round((p[..., 0] - x0) / .5).astype(int), np.round((p[..., 2] - z0) / .5).astype(int); return grad_vu[j.clip(0, n - 1), i.clip(0, n - 1)]
    M2, C2, UU = [], [], []; esc = np.array(S['escaliers'])
    for k, (r, y) in enumerate(zip(S['r'], S['h'])):
        for a in ang[:-1]:
            am = a + 1.
            if not dans(r + dr / 2, am): continue
            b_ = np.array([a, a + 2.]); bas, haut = y - dh, y; ha = haut + LEVE; ls = np.radians(b_) * r * 100; ls = (ls - np.floor(ls[0] / 800) * 800 + 37 * (k % 3)).clip(0, 899); UU += [np.array([[ls[0], 1], [ls[1], 1], [ls[1], 44], [ls[0], 44]]), np.array([[ls[0], 45], [ls[1], 45], [ls[1], 118], [ls[0], 118]])]; M2.append(np.stack([pol(r, b_, bas + LEVE - .02)[0], pol(r, b_, bas + LEVE - .02)[1], pol(r, b_, ha)[1], pol(r, b_, ha)[0]])); M2.append(np.stack([pol(r, b_, ha)[0], pol(r, b_, ha)[1], pol(r + dr, b_, ha)[1], pol(r + dr, b_, ha)[0]]))
            if k % 3 == 0: k2 = min(k + 3, len(S['r'])); C2.append(np.stack([pol(r, b_, bas + LEVE)[0], pol(r, b_, bas + LEVE)[1], pol(S['r'][0] + dr * k2, b_, S['h'][0] + dh * (k2 - 1) + LEVE)[1], pol(S['r'][0] + dr * k2, b_, S['h'][0] + dh * (k2 - 1) + LEVE)[0]]))
    m.echantillon_photo = im
    def dresse(Q, mat, U_=None, **k): Q = np.array(Q); q = quads(Q, uv(Q[..., [0, 2]]) if U_ is None else np.array(U_, float), T if U_ is None else m.ech['gradin'], mat, **k); nn = q.normales(); vers_c = np.array([c[0], 0, c[1]]) - q.centres(); vers_c[:, 1] = 0; vers_c /= np.linalg.norm(vers_c, axis=1, keepdims=True); inv = nn[:, 1] + (nn * vers_c).sum(1) < 0; q.P[inv] = q.P[inv][:, ::-1]; q.U[inv] = q.U[inv][:, ::-1]; return q
    g = dresse(M2, 'pierre', UU, A=20.); m.ajoute(g, K=0, L=0); f = dresse(C2, 'moellon', A=30.); m.ajoute(f, K=1, L=2)
    for e in esc:                                                       # escaliers rayonnants : deux marches par gradin
        for k, (r, y) in enumerate(zip(S['r'], S['h'])):
            if not dans(r + dr / 2, e): continue
            t = np.array([np.cos(np.radians(e)), 0, np.sin(np.radians(e))]); p0 = pol(r, e, 0.); d = np.array([np.sin(np.radians(e)), 0, -np.cos(np.radians(e))]); Q = boite(-.55, y - dh + LEVE - .05, -dr * .5, .55, y - dh * .5 + LEVE, .02); B = np.stack([t, UP, d], 1); m.ajoute(Q.bouge(B, (p0[0], 0, p0[2])), 'pierre', 'dalle', L=0)
    # --- orchestre
    e, WW, HH = (marbre_odeon if cle == 'odeon_antique' else marbre_grand)(m); ro, yo = S['r_orch'], S['orchestre'] + LEVE; lat = np.array([-dir_[1], dir_[0]]); demi = np.linspace(-np.pi / 2, np.pi / 2, 33); arc_ = lambda r, y: np.array([[*(c + dir_ * r * np.cos(t) + lat * r * np.sin(t)), y] for t in demi])[:, [0, 2, 1]]
    def anneau(r_a, r_b, ya, yb, mat, tex):
        G = np.stack([arc_(r_a, ya), arc_(r_b, yb)]); q = grille(G); nn = q.normales(); v = np.array([c[0], 0, c[1]]) - q.centres(); v[:, 1] = 0; v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6); k = nn[:, 1] + (nn * v).sum(1) * (1 if yb >= ya else -1) < 0; q.P[k] = q.P[k][:, ::-1]; q.A[:] = 20; return m.ajoute(q, mat, tex, L=2)
    G = np.stack([arc_(ro, yo), np.repeat(np.array([[c[0], yo, c[1]]]), 33, 0)]); q = grille(G); k = q.normales()[:, 1] < 0; q.P[k] = q.P[k][:, ::-1]; xz = q.P[..., [0, 2]] - c; q.U = np.stack([((xz @ dir_) * e).clip(0, WW - 1), ((xz @ lat) * e + HH / 2).clip(0, HH - 1)], -1); q.T[:] = m.ech['marbre']; m.ajoute(q, 'pierre', L=2, O=0)
    a_, b__ = c + lat * (ro + 1.5) , c - lat * (ro + 1.5); m.ajoute(plaque(np.array([a_, b__, b__ - dir_ * 1.6, a_ - dir_ * 1.6]), yo - .6, yo - .01), 'pierre', 'dalle', L=2)          # seuil entre l'orchestre et la scène
    if 'scene' in S:                                                    # plancher de scène
        y, p = S['scene']; p = np.array(p); d = p[3] - p[0]; L_ = np.linalg.norm(d); nb = int(np.ceil(L_ / 5.)); lx = lambda t, k: p[0] * (1 - t) + p[3] * t if k == 0 else p[1] * (1 - t) + p[2] * t
        for i in range(nb):
            q = np.array([lx(i / nb, 0), lx(i / nb, 1), lx((i + 1) / nb, 1), lx((i + 1) / nb, 0)]); s = plaque(q, y - .9, y + LEVE); xz = s.P[..., [0, 2]] - q[0]; e1 = (q[3] - q[0]) / np.linalg.norm(q[3] - q[0]); e2 = np.array([-e1[1], e1[0]]); hz = np.abs(s.normales()[:, 1]) > .5; u, v = xz @ e1, xz @ e2; v = np.where(hz[:, None], np.abs(v) % 1e9, s.P[..., 1] - y + .9)
            s.U = np.stack([(u * 100).clip(1, 510), (np.where(hz[:, None], v / 7.2 * 1.0, v / 7.2) * 255).clip(1, 254)], -1); s.T[:] = m.ech['plancher']; m.ajoute(s, 'bois', L=2)
    # --- degrés bas de l'orchestre (sièges des notables) et muret du podium
    y = yo; r = ro
    for k, (rr, dy) in enumerate(((ro + .0, .10), (ro + .75, .12), (ro + 1.5, .12)) if cle == 'theatre_antique' else ((ro, .12), (ro + 1.1, .14), (ro + 2.2, .14))): anneau(rr, rr + .001, y, y + dy, 'pierre', 'dalle'); y += dy; anneau(rr, rr + (.75 if cle == 'theatre_antique' else 1.1), y, y, 'pierre', 'dalle'); r = rr + (.75 if cle == 'theatre_antique' else 1.1)
    if r < r0 - .3: anneau(r, r0 + .05, y, y, 'pierre', 'dalle')
    m.uni('fer', (52, 52, 54), 2)                                        # mains courantes des escaliers
    for e_ in esc[1:-1:2] if len(esc) > 4 else esc[1:3]:
        L_ = [k for k in range(len(S['r'])) if dans(S['r'][k] + dr / 2, e_)]
        if len(L_) < 6: continue
        k0, k1 = L_[0], L_[-1]; da = np.degrees(.62 / (S['r'][k0] + 2)); A_, B_ = pol(S['r'][k0], e_ + da, S['h'][k0] + LEVE + .9), pol(S['r'][k1], e_ + da * S['r'][k0] / S['r'][k1], S['h'][k1] + LEVE + .9); m.ajoute(tube([A_, B_], .022, 6), 'fer', 'fer')
        for t in np.linspace(0, 1, max(3, (k1 - k0) // 3)): p = A_ + (B_ - A_) * t; m.ajoute(tube([p - (0, .98, 0), p], .018, 5, False), 'fer', 'fer')


def theatre_antique(m): theatre(m, 'theatre_antique')
def odeon_antique(m): theatre(m, 'odeon_antique')
