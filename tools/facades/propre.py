"""Mur propre : couleur par zone x détails bornés, au lieu de la photo corrigée.
La photo porte trop de lumière (ombres mal rattrapées, reflets, coulures d'exposition) pour servir de peinture : on n'en garde que
  1. une couleur par zone (étage de pierre, comble, partie accolée : seuls les changements francs, droits et nets comptent) ;
  2. les détails d'architecture (moulures, joints, encadrements, bandeaux) : écarts au mur voisin, bornés, renforcés le long des horizontales et des verticales.
Aucune tache possible : tout ce qui est lent et ne suit pas une ligne de l'architecture disparaît."""
import warnings
from base import *
LUM = np.array([.12, .60, .28], np.float32)                      # poids de clarté (B, V, R)

# ---------- couleur vraie du mur
# repères (log R/V et log B/V linéaires en fonction du log de V) mesurés sur 2 000 façades : voile bleu des ombres profondes, blanchiment au soleil. calibre.py les refait par quartier.
CAL = dict(ombre=dict(rg=(.010, -.093, -.009), bg=(-.031, .112, .029), L=46.), soleil=dict(rg=(.017, -.119, -.025), bg=(-.041, .144, .052), L=90.))
MOY = (.15, -.14, 76.5)                                          # le mur lyonnais moyen, mesuré depuis la rue (rue.py, 880 façades de la Presqu'île, chaussée prise pour neutre) : beige clair, deux fois moins jaune qu'on ne le croit d'avion
MOYS = dict(art_deco=(.15, -.14, 77.5), moderne=(.12, -.13, 78.5), contemporain=(.12, -.125, 78.))
# écarts mesurés -> écarts vrais : même répartition à l'ombre et au soleil ; un mur n'est presque jamais verdâtre ni mauve, souvent rose ou ocre
RG = dict(ombre=((-.6, -.2, -.09, 0, .11, .34, .9), (-.06, -.045, -.02, 0, .04, .19, .50)), soleil=((-.4, -.146, -.03, 0, .04, .18, .42, 1.), (-.06, -.045, -.012, 0, .03, .16, .38, .62)))
BG = dict(ombre=((-.7, -.23, -.08, 0, .09, .18, .6), (-.34, -.13, -.03, 0, .02, .035, .05)), soleil=((-.8, -.42, -.16, -.037, 0, .03, .11, .5), (-.55, -.34, -.12, -.025, 0, .015, .035, .05)))
CL = dict(ombre=((-30, 0, 25), (-6, 0, 6)), soleil=((-45, -16, 0, 6), (-9, -4.5, 0, 6)))
def ecarts(T, lum):
    """écarts de la couleur brute T (BVR sRGB 0-255) au mur moyen pris sous la même lumière : (log R/V, log B/V, clarté L)"""
    if lum == 'rue': l = np.power(np.maximum(np.float32(T), 1.5) / 255, 2.2); return math.log(float(l[2] / l[1])) - MOY[0], math.log(float(l[0] / l[1])) - MOY[1], 0.      # vue de la rue, déjà ramenée au neutre
    k = CAL[lum]; l = np.power(np.maximum(np.float32(T), 1.5) / 255, 2.2); v = math.log(float(l[1])); p = (1, v, v * v); L = cv2.cvtColor(np.float32([[np.clip(T, 0, 255) / 255.]]), cv2.COLOR_BGR2LAB)[0, 0, 0]
    return math.log(float(l[2] / l[1])) - sum(a * b for a, b in zip(k['rg'], p)), math.log(float(l[0] / l[1])) - sum(a * b for a, b in zip(k['bg'], p)), float(L) - k['L']
def teinte_vraie(T, lum, decal=(0., 0., 0.), st=None):
    """couleur du mur sans la lumière du vol ; decal = écarts habituels du quartier et de l'orientation (couleurs.py)"""
    r, b, l = ecarts(T, lum); m = MOYS.get(st, MOY)
    if lum == 'rue': return depuis(m[2] - 32 * max(0., r - .09) - 4 * max(0., -b - .12), float(np.clip(MOY[0] + r, -.08, .85)), float(np.clip(MOY[1] + b, -.9, .08)))      # plus bleu que cela, c'est le reflet du ciel dans les vitres
    r, b = float(np.interp(r - decal[0], *RG[lum])), float(np.interp(b - decal[1], *BG[lum]))
    return depuis(m[2] + float(np.interp(l - decal[2], *CL[lum])) - 32 * max(0., r - .09) - 4 * max(0., -b - .12), m[0] + r, m[1] + b)      # un enduit rouge ou ocre est plus sombre qu'un enduit crème
def neutre(T, lum, Tv, decal=(0., 0., 0.)):
    """pour ce qui n'est pas le mur (vitres, volets, portes) : (couleur brute, couleur vraie) d'un gris moyen sous la même lumière ; le mur peut être rouge, le volet gris reste gris"""
    if lum == 'rue': g = lambda t: np.full(3, 255 * float(np.power(np.float32(t) / 255, 2.2) @ np.float32([.0722, .7152, .2126])) ** (1 / 2.2), np.float32); return g(T), g(Tv)
    k = CAL[lum]; l = np.power(np.maximum(np.float32(T), 1.5) / 255, 2.2); v = math.log(float(l[1])); p = (1, v, v * v); a = np.float32([math.exp(sum(x * y for x, y in zip(k['bg'], p)) + decal[1]), 1, math.exp(sum(x * y for x, y in zip(k['rg'], p)) + decal[0])])
    Y = np.float32([.0722, .7152, .2126]); lv = np.power(np.float32(Tv) / 255, 2.2); a = a * float(l @ Y) / float(a @ Y); c = np.float32([math.exp(MOY[1]), 1, math.exp(MOY[0])]); c = c * float(lv @ Y) / float(c @ Y); g = lambda t: 255 * np.power(np.clip(t, 1e-5, 1), 1 / 2.2); return g(a), g(c)
def depuis(L, r, b):
    """couleur BVR de clarté L et de rapports log R/V = r, log B/V = b"""
    q = np.float32([math.exp(b), 1., math.exp(r)]); y = float(q @ np.float32([.0722, .7152, .2126])); return np.clip(np.power(np.clip(q * ((L + 16) / 116) ** 3 / y, 0, 1), 1 / 2.2) * 255, 0, 255)
def ton(z):
    """couleur dominante d'un échantillon (n, 3) de mur : médiane des pixels ni sombres ni brillants"""
    if len(z) > 30000: z = z[::len(z) // 30000]
    l = z.max(1); a, b = np.percentile(l, [25, 80]); return mdn0(z[(l >= a) & (l <= b)])
def mesure_teinte(g, mur, omb, ppm):
    """couleur brute et lumière : au soleil d'abord (plus sûr), à l'ombre sinon -> (T ou None, 'soleil'|'ombre', pixels)"""
    n = int(mur.sum())
    if n < 60: return None, 'ombre', 0
    s, o = mur & (omb < .05), mur & (omb > .95); ns, no = int(s.sum()), int(o.sum()); lum = 'soleil' if ns > .25 * n and ns > 3 * ppm * ppm or no < 60 else 'ombre'; k = s if lum == 'soleil' else o
    if max(ns, no) < 60: k = mur
    T = ton(g[k].astype(np.float32))
    if lum == 'soleil' and T.max() < 118: lum = 'ombre'          # « au soleil » mais sombre : ombre que rien n'annonçait
    return T, lum, int(k.sum())

# ---------- zones : changements de matière francs et droits
@nb.njit(cache=True)
def _sauts(X, K, q, a, b, c, g, m, seuil, tout, L, J):
    """force du changement de matière à chaque pas (0 = rien) : médiane par ligne et par bloc, puis comparaison de part et d'autre"""
    n, w, _ = X.shape; nb_ = len(q) - 1; V = np.zeros((n + 1, nb_, 3)); O = np.zeros((n + 1, nb_)); buf = np.empty(w)      # sommes cumulées
    for i in range(n):
        for k in range(nb_):
            nn = 0
            for j in range(q[k], q[k + 1]): nn += K[i, j]
            O[i + 1, k] = O[i, k] + (nn > 0)
            for t in range(3):
                v = 0.
                if nn > 0:
                    z = 0
                    for j in range(q[k], q[k + 1]):
                        if K[i, j]: buf[z] = X[i, j, t]; z += 1
                    v = np.median(buf[:z])
                V[i + 1, k, t] = V[i, k, t] + v
    D = np.empty((nb_, 3)); P = np.empty((nb_, 3)); R_ = np.empty((nb_, 3)); d = np.empty(3)
    for i in range(g, n - g):
        s = 0; e = [(i + c, i + a, i - a, i - c), (i + c, i + b + 1, i - b, i - c)]
        for k in range(nb_):
            ok = True
            for h in range(2):
                u0, u1, l0, l1 = e[h]; u1 = min(u1, n); l0 = max(l0, 0); nu = O[u1, k] - O[u0, k]; nl = O[l1, k] - O[l0, k]
                if nu <= 0 or nl <= 0: ok = False; break
                for t in range(3):
                    v = (V[u1, k, t] - V[u0, k, t]) / nu - (V[l1, k, t] - V[l0, k, t]) / nl
                    if h == 0: D[s, t] = v
                    else: P[s, t] = v
            if ok: s += 1
        if s < max(1., .5 * nb_) or (s < 2 and w > 4 * m): continue
        for t in range(3): d[t] = np.median(D[:s, t])
        l = d[0] * L[0] + d[1] * L[1] + d[2] * L[2]; ch = max(abs(d[0] - l), abs(d[1] - l), abs(d[2] - l)); f = (l * l + (2.2 * ch) ** 2) ** .5
        if f < seuil: continue
        dd = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; r = 0
        for k in range(s): r += (D[k, 0] * d[0] + D[k, 1] * d[1] + D[k, 2] * d[2] > .45 * dd) and (P[k, 0] * d[0] + P[k, 1] * d[1] + P[k, 2] * d[2] > .6 * dd)
        if r / s > .72: J[i] = f * r / s
def _coupures(X, K, m, seuil, mini):
    """X (n, w, 3) log de couleur, K (n, w) matière sûre, m = pas par mètre ; coupures perpendiculaires au premier axe : nettes (en 25 cm), franches, et vues d'un bout à l'autre du mur"""
    n, w = K.shape; a, b, c = int(round(1.4 * m)), max(2, int(round(.5 * m))), max(1, int(round(.13 * m))); nb_ = max(1, min(8, int(w / m / 1.2))); g = max(b, int(.8 * m))
    if n < 2 * a or n < 2 * g + 2 or w < m: return []
    J = np.zeros(n); _sauts(np.ascontiguousarray(X, np.float64), np.ascontiguousarray(K, np.uint8), np.linspace(0, w, nb_ + 1).astype(np.int64), a, b, c, g, m, seuil, True, LUM.astype(np.float64), J); out = []
    while J.max() > 0:
        i = int(J.argmax()); J[max(0, i - int(.8 * m)):i + int(.8 * m) + 1] = 0
        if all(abs(i - o) >= mini * m for o in out + [0, n]): out.append(i)
    return sorted(out)
def _paliers(X, K, cp):
    """couleur par segment, écart à la zone principale (la plus étendue) ; écarts de clarté seule adoucis (souvent de la lumière) -> (écarts, segment principal)"""
    n = len(X); z = np.zeros((n, 3), np.float32); B = [0] + cp + [n]; S = []
    for i, j in zip(B[:-1], B[1:]):
        k = K[i:j]; c = mdn0(X[i:j][k]) if k.sum() > 8 else None; S.append([i, j, c, int(k.sum())])
    vus = [s for s in S if s[2] is not None]
    if not vus: return z, (0, n)
    # partie cachée : elle prolonge la zone voisine
    for t, s in enumerate(S):
        if s[2] is None: s[2] = min(vus, key=lambda v: min(abs(v[0] - s[1]), abs(s[0] - v[1])))[2]
        s.append(len(S) == 1 or s[3] >= .08 * sum(v[3] for v in vus))
    p = max(S, key=lambda s: (s[1] - s[0]) * (1 if s[4] else .25)); r = p[2]
    for i, j, c, *_ in S:
        d = c - r; l = float(d @ LUM); ch = d - l; t = float(np.abs(ch).max())
        if ch[1] - ch[2] > .06 and c[1] > c[2] + .02: continue             # plus vert que le mur : du feuillage, pas une matière
        if t < .055 + .3 * abs(l): z[i:j] = np.sign(l) * max(0, abs(l) - .16) * .3; continue
        z[i:j] = np.sign(l) * max(0, abs(l) - .06) * .85 + ch
    return np.clip(z, -.8, .4), (p[0], p[1])
def zones(X, W, m):
    """X (h, w, 3) log de couleur à m px par mètre, W = part de mur sûr -> (champ constant par morceaux : étages de matière différente puis parties accolées, masque de la zone principale)"""
    h, w = W.shape; Z = np.zeros((h, w, 3), np.float32); K = W > .5; P = np.ones((h, w), bool)
    if K.sum() < 30: return Z, P
    c = _coupures(X, K, m, .16, 1.2)
    if c: z, (i, j) = _paliers(X, K, c); Z += z[:, None]; P[:i] = P[j:] = False
    Y = (X - Z).transpose(1, 0, 2); c = _coupures(Y, K.T, m, .26, 2.4)
    if c: z, (i, j) = _paliers(Y, K.T, c); Z += z[None]; P[:, :i] = P[:, j:] = False
    return Z, P

# ---------- détails
def _borne(d, bas, haut): return np.where(d < 0, -bas * np.tanh(-d / bas), haut * np.tanh(d / haut))
def _longues(D, P, ppm, long_):
    """lignes horizontales d'au moins long_ mètres : médiane le long de la ligne, gardée seulement si les trois quarts de sa longueur sont d'accord. Une tache, un halo de fenêtre, une fenêtre mal lue n'y passent pas"""
    h, w = P.shape; n = max(1, int(round(w / (.5 * ppm)))); W = cv2.resize(P, (n, h), interpolation=cv2.INTER_AREA).reshape(h, n); A = cv2.resize(D * P[..., None], (n, h), interpolation=cv2.INTER_AREA).reshape(h, n, 3) / np.maximum(W, 1e-3)[..., None]
    r = min(n, max(3, int(round(long_ / .5)))); i = np.clip(np.arange(n) - r // 2, 0, n - r)[:, None] + np.arange(r); K = (W > .3)[:, i]; V = np.where(K[..., None], A[:, i], np.inf); nb_ = K.sum(-1); S = np.sort(V, 2); c = np.maximum(nb_ - 1, 0) // 2; med = np.take_along_axis(S, c[..., None, None], 2)[:, :, 0]; med[nb_ == 0] = 0
    q = np.where(K, A[:, i] @ LUM, 0); l = med @ LUM; accord = ((q * np.sign(l)[..., None] > .35 * np.abs(l)[..., None]) & K).sum(-1) / np.maximum(nb_, 1)
    g = np.clip((accord - .70) / .14, 0, 1) * (nb_ >= max(2, .5 * r)) * np.clip((np.abs(l) - .035) / .03, 0, 1)
    if h > 4: s = cv2.blur((np.abs(l) * g).astype(np.float32), (1, 3)); g = g * np.clip(3 * s / np.maximum(np.abs(l), 1e-3) - .9, 0, 1)      # une ligne d'un seul pixel d'épaisseur est un défaut de la photo
    g = g * np.clip(((g > .3)[:, i].mean(-1) - .5) / .2, 0, 1)      # et un tiret isolé n'est pas une ligne
    return cv2.resize((med * g[..., None]).astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR).reshape(h, w, 3)
def _detail(X, mur, det, ppm, chroma=.10):
    """X : log de couleur, zones déjà retirées -> écarts des seules longues lignes d'architecture (bandeaux, corniches, refends : 6 m au moins ; pilastres, chaînes, descentes : deux étages au moins ; ou toute la façade si elle est plus petite).
    Tout le reste est uni : un enduit lyonnais l'est presque, et le moteur ajoute lui-même le grain, la salissure sous les appuis, les encadrements"""
    h, w = mur.shape; k = 4 if ppm >= 12 else 3 if ppm > 7 else 2; ws, hs = max(2, w // k), max(2, h // k); m = ppm / k
    med = mdn0(X[mur]) if mur.sum() > 20 else mdn0(X.reshape(-1, 3)); R_ = X - med; L = R_ @ LUM; C = R_ - L[..., None]
    g = int(.3 * ppm) | 1; O = ((np.abs(L) > .5) | (np.abs(C).max(-1) > .17)).astype(np.uint8); O = cv2.morphologyEx(O, cv2.MORPH_OPEN, np.ones((g, g), np.uint8)); O = cv2.dilate(O, np.ones((g, g), np.uint8)) > 0      # corps étrangers
    det = det & ~O; sur = mur & ~O & (np.abs(L) < .6)
    if sur.sum() < 30: return np.zeros((h, w, 3), np.float32), det
    W = cv2.resize(sur.astype(np.float32), (ws, hs), interpolation=cv2.INTER_AREA); A = cv2.resize(R_ * sur[..., None], (ws, hs), interpolation=cv2.INTER_AREA); n, d = A * 0., W * 0.
    for s, p in ((.7, 1.), (1.6, .03), (4., .001)): n = n + p * cv2.GaussianBlur(A, (0, 0), s * m, borderType=cv2.BORDER_REPLICATE); d = d + p * cv2.GaussianBlur(W, (0, 0), s * m, borderType=cv2.BORDER_REPLICATE)
    B = cv2.resize(n / np.maximum(d, 1e-5)[..., None], (w, h), interpolation=cv2.INTER_LINEAR); P = det.astype(np.float32); D = ((R_ - B) * P[..., None]).astype(np.float32)
    H = _longues(D, P, ppm, 6.5); V = _longues((D - H * P[..., None]).transpose(1, 0, 2), P.T, ppm, 6.).transpose(1, 0, 2); S = H + V; l = S @ LUM
    return (_borne(l, .30, .15)[..., None] + np.clip(S - l[..., None], -.6 * chroma, .6 * chroma)).astype(np.float32), det
def carte(c, mur, det, ppm, yc=0, vu=None, chroma=.10):
    """c : image du mur (BVR flottant, parties cachées déjà recopiées), mur : pixels sûrs de matière, det : pixels dont le détail compte (mur, moulures, bandeaux ; ni ouvertures, ni raccords), yc : bas du comble brisé (px)
    -> (M (h, w, 3) : multiplicateur de la teinte du mur, 1 en moyenne ; masque de la zone principale ; None ou écarts bruts (log) des autres zones)"""
    h, w = mur.shape; M = np.ones((h, w, 3), np.float32); tout = np.ones((h, w), bool)
    if mur.sum() < 1.5 * ppm * ppm: return M, tout, None
    if yc and yc < h - ppm:                                      # comble brisé : zinc ou ardoise, traité à part avec sa propre couleur
        M[yc:], P, Zb = carte(c[yc:], mur[yc:], det[yc:], ppm, 0, None if vu is None else vu[yc:], chroma); tout[:yc] = False; tout[yc:] = P
        X = np.log(np.maximum(c[:yc], 0) + 8.).astype(np.float32); l = X @ LUM; a = det[:yc] & (l > mdn(l) - .5); q = mur[yc:] & P
        if a.sum() > ppm * ppm and q.sum() > 50:
            t = mdn0(X[a]) - mdn0(np.log(c[yc:][q] + 8.)); t = np.clip(t, -1.1, .15); l = float(t @ LUM); t = l + np.clip(t - l, -.25, .16) * .6; D, _ = _detail(X, a, a, ppm, .04); M[:yc] = np.exp(l + .8 * D)
        if Zb is not None: Z = np.zeros((h, w, 3), np.float32); Z[yc:] = Zb; Zb = Z
        return M, tout, Zb
    X = np.log(np.maximum(c, 0) + 8.).astype(np.float32); m = 5.; k = m / ppm; ws, hs = max(2, int(round(w * k))), max(2, int(round(h * k))); u = mur if vu is None else mur & vu
    if h > 3 * ppm and u.sum() > 4 * ppm * ppm:
        W = cv2.resize(u.astype(np.float32), (ws, hs), interpolation=cv2.INTER_AREA); Xs = cv2.resize(X * u[..., None], (ws, hs), interpolation=cv2.INTER_AREA) / np.maximum(W, 1e-3)[..., None]; Z, P = zones(Xs, W, m)
        if Z.any(): Z = cv2.resize(Z, (w, h), interpolation=cv2.INTER_NEAREST); tout = cv2.resize(P.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST) > 0
        else: Z = 0.
    else: Z = 0.
    D, _ = _detail(X - Z, mur, det, ppm, chroma); M = np.exp(np.clip(D, -1.2, .5)).astype(np.float32); return M, tout, Z if isinstance(Z, np.ndarray) else None
def pose(M, T, Z=None, Tb=None, lum='ombre', st=None, yc=0):
    """couleur finale (BVR flottant) : la teinte du mur, ou celle de chaque zone, multipliée par les détails ; hautes lumières adoucies ; le comble (au-dessus de yc) devient gris zinc ou ardoise"""
    B = np.power(np.float32(T) / 255., 2.2)
    if Z is not None and Tb is not None:                         # chaque zone passe par le même étalonnage que le mur ; sa clarté suit l'écart mesuré
        C = np.broadcast_to(B, M.shape).copy(); L0 = cv2.cvtColor(np.float32([[np.float32(T) / 255.]]), cv2.COLOR_BGR2LAB)[0, 0, 0]; q = np.round(Z * 200).astype(np.int64); cle = q[..., 0] * 4000003 + q[..., 1] * 2003 + q[..., 2]
        for k in np.unique(cle):
            m = cle == k; z = Z[m][0]
            if not np.abs(z).max() > .004: continue
            t = teinte_vraie(np.clip(np.float32(Tb) * np.exp(z), 1, 255), lum, st=st); l = np.power(np.float32(t) / 255, 2.2); Y = float(l @ np.float32([.0722, .7152, .2126])); C[m] = l * (((L0 * math.exp(.733 * float(z @ LUM)) + 16) / 116) ** 3 / max(Y, 1e-4))
        B = C
    L = B * np.power(M, 2.2)
    if yc: y = L[:yc] @ np.float32([.0722, .7152, .2126]); L[:yc] = y[..., None] * .58 * np.float32([1.03, 1.0, .97])       # zinc ou ardoise : gris moyen, à peine froid
    m = L.max(2, keepdims=True); k = np.where(m > .75, (.75 + .25 * (1 - np.exp(-(m - .75) / .25))) / np.maximum(m, 1e-3), 1); return 255 * np.power(np.clip(L * k, 0, 1), 1 / 2.2)

# ---------- assemblage pour une façade lue
def matiere(p, h, w): return cv2.resize((p[2] + p[11] * .5 - p[3] - p[8] - p[12] - p[4] - p[7] - p[10] * .6 - p[5] * .5).astype(np.float32), (w, h)) > .45
def masques_mur(f, a, p, d, r, ppm):
    """-> (mur, det) : matière sûre (sans ouvertures ni raccords), zones où le détail de la photo compte"""
    h, w = a['m'].shape; e = .11 * ppm; o_ = np.zeros((h, w), np.uint8)
    for o in d['ou']:
        x0, x1, y0, y1 = o['x0'] - e, o['x1'] + e, o['y0'] - e, o['y1'] + e
        if o['b'] == 'balconnet': cv2.rectangle(o_, (int(x0 - .3 * ppm), int(y1 - .9 * ppm)), (int(x1 + .3 * ppm), int(y1 + .5 * ppm)), 1, -1)
        elif o['b'] == 'garde': y1 += .20 * ppm
        cv2.rectangle(o_, (int(x0), int(y0)), (int(np.ceil(x1)), int(np.ceil(y1))), 1, -1)
    for l in d['li']:
        if l[0] == 'balcon': y = (f['v1'] - l[1]) * ppm - (l[7] * ppm / 2 if l[7] else 0); cv2.rectangle(o_, (int(l[2] * ppm - 4), int(y - .15 * ppm)), (int(l[3] * ppm + 4), int(y + 1.3 * ppm)), 1, -1)
    bad = r['bad']; cl = (cv2.resize((p[3] + p[8] + p[12] + p[4] + 1.3 * p[7]).astype(np.float32), (w, h)) > .42) & ~bad; cl = cv2.dilate(cl.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    # raccords : limite d'ombre, limite de la partie cachée : la photo y ment
    g = int(.36 * ppm) | 1; N = np.ones((g, g), np.uint8); s = (a['omb'] > .5).astype(np.uint8); rac = cv2.dilate(s, N) != cv2.erode(s, N) if a['genre'] == 'mixte' else np.zeros((h, w), bool)
    if 'rue' in a: g = int(.25 * ppm) | 1; N = np.ones((g, g), np.uint8); s = a['rue'].astype(np.uint8); rac |= cv2.dilate(s, N) != cv2.erode(s, N)      # couture entre la photo d'avion et la vue de la rue
    if bad.any(): g = int(.3 * ppm) | 1; N = np.ones((g, g), np.uint8); b = bad.astype(np.uint8); rac |= cv2.dilate(b, N) != cv2.erode(b, N)
    det = r['con'] & (o_ == 0) & ~cl & ~rac & ~r['vide']; det[r['lim']:] = False; return det & (matiere(p, h, w) | bad), det
