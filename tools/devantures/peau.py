"""La photo redressée devient la devanture : lumière retirée, passants et tables effacés, vitrages repérés montant par montant.
  neutre(r, f, te, k) -> image linéaire ramenée à la matière, exposition ; vitrages(...) -> glaces, portes ; bouche_trous(...)
Format convenu avec BOUTIQUES : docs/equipes/devantures.md, « La photo comme devanture »."""
from enseignes import *
from enseignes import _med, _ecart, _montants
import collections
LIN = ((np.arange(256) / 255.) ** 2.2).astype(np.float32); LUM = np.float32([.0722, .7152, .2126]); _TS4 = np.clip(np.power(np.arange(4096) / 4095., 1 / 2.2) * 255. + .5, 0, 255).astype(np.uint8)
def srgb(x): return np.take(_TS4, np.clip(x * 4095. + .5, 0, 4095).astype(np.uint16))
def segs(r, forme=None): s = r['seg'] if r['seg'].ndim == 2 else r['seg'].argmax(0).astype(np.uint8); return cv2.resize(s, forme or r['net'].shape[1::-1], interpolation=cv2.INTER_NEAREST)
def _flou(V, W, s):
    """moyenne pondérée à grande échelle, et confiance"""
    a, b = [cv2.GaussianBlur(q, (0, 0), s, borderType=cv2.BORDER_REFLECT) for q in (V * W, W)]; return a / np.maximum(b, 1e-5), b
def mur_nu(r, f, n):
    """(image réduite n) -> masque du mur nu de l'immeuble, vu, sans passant"""
    s = segs(r, n.shape[1::-1]); v = cv2.resize((r['vu'] & ~r['bouche']).astype(np.uint8), n.shape[1::-1], interpolation=cv2.INTER_NEAREST) > 0; m = np.isin(s, (2, 10, 11)) & v; q = dict(r, net=n, ppm=r['ppm'] / 4, vu=v); pe = pierre(q, f)
    if pe is not None: m &= np.linalg.norm((cv2.cvtColor(n, cv2.COLOR_BGR2LAB).astype(np.float32) - pe) * (.10, 1., 1.), axis=2) < 17
    return m
def mur_vrai(r, f):
    """teinte vraie du mur (sRGB r, v, b) : balance des blancs corrigée par le gris du sol, clarté de la photo -> ([r, v, b], pixels) ou None"""
    n = cv2.resize(r['net'], None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); m = mur_nu(r, f, n) & (r['y1'] - (np.arange(n.shape[0]) + .5) * 4 / r['ppm'] > max(f['s']) + 3.9)[:, None]
    if m.sum() < 150: return None
    x = LIN[np.clip(np.median(n[m], 0), 1, 255).astype(int)]; g = r.get('gris'); g = LIN[np.clip(np.array(g), 1, 255).astype(int)] if g else np.ones(3); q = g.mean() / g; return srgb(x * np.clip(1 + .8 * (q - 1), .72, 1.4))[::-1].tolist(), int(m.sum())
def neutre(r, f, te=None, k=None):
    """image linéaire ramenée à la matière. te : couleur vraie du mur (r, v, b), relevée par FAÇADES-PHOTO ; k : gains (b, v, r) d'une façade voisine quand celle-ci n'a pas assez de mur nu -> (image linéaire, gains ou None)"""
    n = cv2.resize(r['net'], None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); m = mur_nu(r, f, n); X = LIN[n]; L = np.log(np.maximum(X @ LUM, 1e-3)); g = None; S = np.zeros_like(L); pp = r['ppm'] / 4
    if m.mean() > .035 and m.sum() > 300:
        W = cv2.erode(m.astype(np.uint8), np.ones((2, 2), np.uint8)).astype(np.float32); W = W if W.sum() > 200 else m.astype(np.float32); md = float(np.median(L[W > 0]))
        for sig, w0 in ((2.4 * pp, .02), (.8 * pp, .06)): v, c = _flou(L - md, W, sig); c = np.clip(c / w0, 0, 1); S = S * (1 - c) + np.clip(v, -1.1, 1.1) * c      # la lumière varie doucement sur le mur : on la mesure là où il est nu, on la prolonge ailleurs
        w = np.median(X[W > 0], 0); t = LIN[np.clip(np.array(te or (176, 168, 156))[::-1], 1, 255).astype(int)]; Yt = float(np.clip(t @ LUM, .20, .60)); e = Yt / math.exp(md); c = (t / (t @ LUM)) / np.maximum(w / (w @ LUM), 1e-3); g = e * np.clip(c, .7, 1.45) ** .6
    x = LIN[r['net']]; h = g if g is not None else k if k is not None else np.full(3, 2.6); x = x * (np.exp(-.85 * cv2.resize(S, r['net'].shape[1::-1], interpolation=cv2.INTER_LINEAR))[..., None] * np.clip(h, .45, 8.).astype(np.float32)[None, None]); return doux(x), g
def doux(x):
    """les hautes lumières se tassent au lieu de brûler"""
    Y = x @ LUM; t = np.where(Y > .55, .55 + .33 * (1 - np.exp(-(Y - .55) / .33)), Y); return x * (t / np.maximum(Y, 1e-4))[..., None]
def bouche_trous(x, r):
    """ce qu'aucune prise n'a vu (passants, tables, voitures) : teinte de ce qui l'entoure, à grande échelle, avec un peu de grain ; il n'en reste ni silhouette ni visage"""
    t = ~r['vu']
    if not t.any(): return x
    n = tuple(max(4, v // 4) for v in x.shape[1::-1]); T = cv2.dilate(cv2.resize(t.astype(np.uint8), n, interpolation=cv2.INTER_AREA), np.ones((3, 3), np.uint8)); T = cv2.dilate(cv2.resize(t.astype(np.float32), n, interpolation=cv2.INTER_AREA), np.ones((3, 3), np.uint8)) > .02; q = cv2.resize(x, n, interpolation=cv2.INTER_AREA); W = 1. - cv2.dilate(T.astype(np.uint8), np.ones((4, 4), np.uint8)).astype(np.float32); V = np.full_like(q, .12)
    for s in (24, 9, 3):
        for c in range(3): v, k = _flou(q[..., c], W, s); a = np.clip(k / .04, 0, 1); V[..., c] = V[..., c] * (1 - a) + v * a
    al = cv2.GaussianBlur(cv2.resize(T.astype(np.float32), x.shape[1::-1], interpolation=cv2.INTER_LINEAR), (0, 0), 1.6)[..., None]; g = np.random.default_rng(1).normal(1, .035, x.shape[:2]).astype(np.float32)[..., None]; return x * (1 - al) + cv2.resize(V, x.shape[1::-1], interpolation=cv2.INTER_LINEAR) * g * al
# ---------- vitrages
class Vitres:
    """tout ce qui sert à chercher les vitrages d'une façade, calculé une fois"""
    def __init__(s, r, f):
        net, ppm = r['net'], r['ppm']; s.r, s.f = r, f; s.lab = cv2.cvtColor(net, cv2.COLOR_BGR2LAB).astype(np.float32); s.g = cv2.GaussianBlur(cv2.cvtColor(net, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.); s.H = cv2.Sobel(s.g, cv2.CV_32F, 0, 1); s.E = np.abs(cv2.Sobel(s.g, cv2.CV_32F, 1, 0)) + np.abs(s.H); S = segs(r); s.O = cv2.GaussianBlur(np.isin(S, (12, 3, 4)).astype(np.float32), (0, 0), .06 * ppm); s.pe = pierre(r, f, s.lab)
def vitrages(V_, lot):
    """vitres du local : entre deux montants, le plus grand intervalle de hauteur qui n'a ni la couleur du cadre ni celle du mur -> ([glaces], [portes]) en [u0, u1, y0, y1]"""
    r, f, lab, g, E, O = V_.r, V_.f, V_.lab, V_.g, V_.E, V_.O; vu, ppm, y1 = r['vu'], r['ppm'], r['y1']; a, b = lot['u0'], lot['u1']; s0 = float(np.interp((a + b) / 2, [0, f['L']], f['s'])); px = lambda u: int(np.clip((u + .4) * ppm, 0, g.shape[1])); py = lambda y: int(np.clip((y1 - y) * ppm, 0, g.shape[0])); d = lot.get('dv') or {}; ba = d.get('bandeau'); haut = min(ba[2] if ba and ba[2] > s0 + 2.1 else s0 + 3.9, s0 + 4.2); X0, X1, Y0, Y1 = px(a), px(b), py(haut), py(s0 + .02)
    if X1 - X0 < 20 or Y1 - Y0 < 40: return [], []
    lz, gz, Ez, Oz = lab[Y0:Y1, X0:X1], g[Y0:Y1, X0:X1], E[Y0:Y1, X0:X1], O[Y0:Y1, X0:X1]; bord = vu[Y0:Y1, X0:X1] & (Ez < 26) & (Oz < .72); C = []; Z = lz[bord]                                 # couleurs du cadre : ce qui est uni, au bord des ouvertures
    if len(Z) > 400: Z = Z[np.random.default_rng(0).choice(len(Z), min(len(Z), 5000), replace=False)]; _, l, c = cv2.kmeans(np.float32(Z), 4, None, (3, 15, .5), 2, cv2.KMEANS_PP_CENTERS); n = np.bincount(l.ravel(), minlength=4) / len(l); C = [c[i] for i in range(4) if n[i] > .14]
    if d.get('_fond') is not None: C.append(cv2.cvtColor(np.uint8([[d['_fond']]]), cv2.COLOR_BGR2LAB)[0, 0].astype(np.float32))
    if V_.pe is not None: C.append(V_.pe)
    if not C: return [], []
    D = np.min([np.linalg.norm((lz - c) * (.42, 1.1, 1.1), axis=2) for c in C], 0); D = cv2.GaussianBlur(np.clip(D / 15., 0, 1.6), (0, 0), 1.5); V = np.clip(np.maximum(D - .35, np.clip((62 - gz) / 40, 0, 1) * .5), 0, 1) * np.clip(Oz * 1.5 - .15, 0, 1); cadre = (D < .30).astype(np.float32); X = lambda u: px(u) - X0; Yr = lambda y: py(y) - Y0; M = [a] + [m for m in _montants(r, a, b, s0 + .5, min(haut, s0 + 2.6)) if a + .12 < m < b - .12] + [b]; G = []
    for u0, u1 in zip(M[:-1], M[1:]):
        x0, x1 = X(u0 + .03), X(u1 - .03)
        if u1 - u0 < .16 or x1 - x0 < 4: continue
        q = V[:, x0:x1].mean(1) - .30; c = np.r_[0, np.cumsum(q)]; m = np.minimum.accumulate(c); k = int((c - m).argmax()); j = int(c[:k + 1].argmin())
        if k - j < .55 * ppm: continue
        cad = cv2.blur(cadre[:, x0:x1].mean(1)[:, None], (1, max(1, int(.035 * ppm)))).ravel(); n = len(cad)            # la vitre va jusqu'à la première traverse, au-dessus et en dessous
        while k < n - 1 and cad[k] < .72: k += 1
        v_ = vu[Y0:Y1, X0:X1][:, x0:x1].mean(1); lim = n - int(.10 * ppm); m_ = max(1, int(.20 * ppm)); j2 = lim                       # et, plus bas qu'une simple tablette, jusqu'au vrai soubassement : le dernier passage de 20 cm qui n'est pas du cadre
        while j2 - m_ > k and not (cad[j2 - m_:j2] < .62).mean() > .8: j2 -= max(1, int(.02 * ppm))
        if j2 - m_ > k: k = j2
        elif k < lim and (v_[k:lim] < .5).mean() > .5: k = max(k, n - int(.30 * ppm))                                                    # bas caché par une table ou une voiture : 30 cm du sol
        b25 = n - int(.25 * ppm)
        if k < b25 and cad[k:n - int(.08 * ppm)].mean() < .78: k = b25                                                                  # pas de vrai soubassement dessous : la glace descend presque au sol
        while j > 0 and cad[j - 1] < .72: j -= 1
        G.append([u0, u1, haut - k / ppm, haut - j / ppm])
    out = []
    for p in G:                                                   # deux bandes de même hauteur séparées par un simple reflet : une seule vitre
        o = out[-1] if out else None
        if o and p[0] - o[1] < .05 and abs(p[2] - o[2]) < .16 and abs(p[3] - o[3]) < .16:
            x, w = X(p[0]), max(1, int(.035 * ppm)); bar = V[Yr(o[3]):max(Yr(o[2]), Yr(o[3]) + 1), max(0, x - w):x + w + 1].mean(0)
            if len(bar) and bar.min() > .33: o[1] = p[1]; o[2], o[3] = min(o[2], p[2]), max(o[3], p[3]); continue
        out.append(p)
    for p in out:                                                 # les bords se calent sur l'arête la plus franche à 9 cm près
        c0, c1 = px(p[0] + .04), px(p[1] - .04)
        for i in (2, 3):
            ys = np.arange(p[i] - .09, p[i] + .091, 1. / ppm); e = [np.abs(V_.H[min(py(v), g.shape[0] - 1), c0:c1]).mean() if c1 > c0 else 0 for v in ys]; p[i] = float(ys[int(np.argmax(e))])
        p[0] += .02; p[1] -= .02
    out = [p for p in out if p[1] - p[0] > .28 and p[3] - p[2] > .6 and (p[1] - p[0]) * (p[3] - p[2]) > .42]; bas = [p for p in out if p[2] < s0 + .26 and p[3] > s0 + 1.8 and .55 < p[1] - p[0] < 2.6]; P = []
    for u, w, y in f['seuils']:
        if not (a - .1 < u < b + .1 and .6 < w < 3.4): continue
        k = min(bas, key=lambda p: abs((p[0] + p[1]) / 2 - u), default=None)
        if k is not None and abs((k[0] + k[1]) / 2 - u) < .9 and k not in P: P.append(k)
    if not P and bas:                                             # pas de seuil relevé : l'ouverture qui descend jusqu'au sol, de la largeur d'une porte
        v = [p for p in bas if .65 < p[1] - p[0] < 1.95]; P = [min(v, key=lambda p: abs((p[1] - p[0]) - .95) + .08 * abs((p[0] + p[1] - a - b) / 2))] if v else []
    return [p for p in out if p not in P], P
def vantaux(r, f, lot):
    """porte d'allée pleine : son rectangle [u0, u1, y0, y1], lu sur la photo"""
    S, k = r['seg'], r['net'].shape[1] / r['seg'].shape[1]; s0 = float(np.interp((lot['u0'] + lot['u1']) / 2, [0, f['L']], f['s'])); p = r['ppm'] / k; c0, c1 = int((lot['u0'] + .4) * p), int((lot['u1'] + .4) * p) + 1; Z = (S[:, max(c0, 0):c1] == 4).astype(np.float32); y = lambda i: r['y1'] - (i + .5) / p; col = Z[max(0, int((r['y1'] - s0 - 2.2) * p)):int((r['y1'] - s0 - .4) * p)].mean(0) if Z.size else np.zeros(1); b = np.nonzero(col > .45)[0]
    if len(b) * .9 / p < .55: return [r2_(lot['u0'] + .05), r2_(lot['u1'] - .05), r2_(s0), r2_(s0 + 2.5)]
    a0, a1 = b[0], b[-1] + 1; li = Z[:, a0:a1].mean(1); i = int((r['y1'] - s0 - 1.6) * p); i = min(max(i, 0), len(li) - 1)
    while i > 0 and li[i - 1] > .35 and y(i - 1) < s0 + 4.6: i -= 1
    return [r2_((max(c0, 0) + a0) / p - .4), r2_((max(c0, 0) + a1) / p - .4), r2_(s0), r2_(max(y(i), s0 + 2.0))]
def r2_(v): return round(float(v), 2)
