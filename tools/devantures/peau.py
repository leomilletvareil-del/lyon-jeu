"""La photo redressée devient la devanture : lumière retirée, passants et tables effacés, vitrages percés, rangée dans des pages.
  neutre(r, f, te, k) -> image ramenée à la matière ; vitrages(r, f, lot) -> { glaces, portes } ; peau(...) -> morceau RGBA prêt à ranger
Format convenu avec BOUTIQUES : docs/equipes/devantures.md, « La photo comme devanture »."""
from enseignes import *
from enseignes import _med, _ecart, _montants
import collections
LIN = ((np.arange(256) / 255.) ** 2.2).astype(np.float32)
def srgb(x): return np.clip(np.power(np.clip(x, 0, None), 1 / 2.2) * 255. + .5, 0, 255).astype(np.uint8)
def segs(r): s = r['seg'] if r['seg'].ndim == 2 else r['seg'].argmax(0).astype(np.uint8); return cv2.resize(s, r['net'].shape[1::-1], interpolation=cv2.INTER_NEAREST)
def _flou(V, W, s):
    """moyenne pondérée à grande échelle (calculée au quart), et confiance"""
    k = max(1, int(s // 6)); h, w = V.shape[:2]; a = cv2.resize(V * W, (max(2, w // k), max(2, h // k)), interpolation=cv2.INTER_AREA); b = cv2.resize(W, (max(2, w // k), max(2, h // k)), interpolation=cv2.INTER_AREA); a, b = [cv2.GaussianBlur(q, (0, 0), s / k, borderType=cv2.BORDER_REFLECT) for q in (a, b)]; return cv2.resize(a / np.maximum(b, 1e-5), (w, h), interpolation=cv2.INTER_LINEAR), cv2.resize(b, (w, h), interpolation=cv2.INTER_LINEAR)
def blanc(r):
    """gains (b, v, r) qui rendent le sol de la rue gris : la teinte de la lumière du jour, à 80 %"""
    g = r.get('gris')
    if not g: return np.ones(3, np.float32)
    g = LIN[np.clip(np.array(g), 1, 255).astype(int)]; q = g.mean() / g; return np.clip(1 + .8 * (q - 1), .72, 1.4).astype(np.float32)
def mur_vrai(r, f):
    """teinte vraie du mur (sRGB r, v, b), balance des blancs corrigée, clarté de la photo -> ([r, v, b], pixels) ou None"""
    if r.get('mur') is not None: c, n = r['mur']
    else:
        s = segs(r); m = (s == 2) & r['vu'] & ~r['bouche'] & (r['y1'] - (np.arange(s.shape[0]) + .5) / r['ppm'] > max(f['s']) + 3.9)[:, None]; n = int(m.sum())
        if n < 2000: return None
        c = np.median(r['net'][m], 0)
    x = LIN[np.clip(np.array(c), 1, 255).astype(int)] * blanc(r); return srgb(x)[::-1].tolist(), n
def neutre(r, f, clarte, k=None):
    """image linéaire ramenée à la matière. clarte : clarté vraie du mur (0 à 1, linéaire) ; k : exposition imposée quand la façade n'a pas assez de mur -> (image linéaire, exposition trouvée ou None)"""
    x = LIN[r['net']] * blanc(r)[None, None]; Y = x @ np.float32([.0722, .7152, .2126]); s = segs(r); m = ((s == 2) | (s == 10) | (s == 11)) & r['vu'] & ~r['bouche']; pe = pierre(r, f); e = None
    if pe is not None: d = np.linalg.norm((cv2.cvtColor(r['net'], cv2.COLOR_BGR2LAB).astype(np.float32) - pe) * (.10, 1., 1.), axis=2); m &= d < 17
    if m.mean() > .035:
        W = cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32); L = np.log(np.maximum(Y, 1e-3)); md = float(np.median(L[W > 0])); pp = r['ppm']; S = np.zeros_like(L)
        for sig, w0 in ((2.2 * pp, .02), (.7 * pp, .06)): v, c = _flou(L - md, W, sig); c = np.clip(c / w0, 0, 1); S = S * (1 - c) + np.clip(v, -1.1, 1.1) * c      # la lumière varie doucement sur le mur : on la mesure là où il est nu, on la prolonge ailleurs
        x = x * np.exp(-.85 * S)[..., None]; e = clarte / math.exp(md)
    g = e if e is not None else k if k is not None else 2.4; return x * float(np.clip(g, .5, 7.)), e
def bouche_trous(x, r, cof):
    """ce qu'aucune prise n'a vu (passants, tables, chaises) : couleur du coffre ou du mur, fondue avec ce qui l'entoure"""
    t = ~r['vu']
    if not t.any(): return x
    t = cv2.dilate(t.astype(np.uint8), np.ones((7, 7), np.uint8)); W = 1. - cv2.dilate(t, np.ones((13, 13), np.uint8)).astype(np.float32); t = t > 0; out = x.copy(); V = np.zeros_like(x); C = np.zeros(t.shape, np.float32)
    for s in (60, 18, 6):
        for c in range(3): v, k = _flou(x[..., c], W, s); a = np.clip(k / .05, 0, 1); V[..., c] = V[..., c] * (1 - a) + v * a
    al = cv2.GaussianBlur(t.astype(np.float32), (0, 0), 1.5)[..., None]; return out * (1 - al) + V * al
# ---------- vitrages
def vitrages(r, f, lot, S=None):
    """vitres du local, montant par montant : dans chaque bande, le plus grand intervalle de hauteur qui n'a ni la couleur du cadre ni celle du mur -> ([glaces], [portes]) en [u0, u1, y0, y1], couleur du cadre"""
    net, vu, ppm, y1 = r['net'], r['vu'], r['ppm'], r['y1']; a, b = lot['u0'], lot['u1']; s0 = float(np.interp((a + b) / 2, [0, f['L']], f['s'])); S = segs(r) if S is None else S; px = lambda u: int(np.clip((u + .4) * ppm, 0, net.shape[1])); py = lambda y: int(np.clip((y1 - y) * ppm, 0, net.shape[0])); d = lot.get('dv') or {}; ba = d.get('bandeau'); haut = min(ba[2] if ba and ba[2] > s0 + 2.1 else s0 + 3.9, s0 + 4.2); lab = cv2.cvtColor(net, cv2.COLOR_BGR2LAB).astype(np.float32); g = cv2.GaussianBlur(cv2.cvtColor(net, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.); E = np.abs(cv2.Sobel(g, cv2.CV_32F, 1, 0)) + np.abs(cv2.Sobel(g, cv2.CV_32F, 0, 1)); zone = np.zeros(vu.shape, bool); zone[py(haut):py(s0 + .02), px(a):px(b)] = True; O = cv2.GaussianBlur(np.isin(S, (12, 3, 4)).astype(np.float32), (0, 0), .06 * ppm)
    # couleurs du cadre : ce qui est uni, au bord des ouvertures ou sous l'enseigne
    bord = zone & vu & (E < 26) & (O < .72); C = []
    Z = lab[bord]
    if len(Z) > 400:
        Z = Z[np.random.default_rng(0).choice(len(Z), min(len(Z), 6000), replace=False)]; _, l, c = cv2.kmeans(np.float32(Z), 4, None, (3, 15, .5), 2, cv2.KMEANS_PP_CENTERS); n = np.bincount(l.ravel(), minlength=4) / len(l); C = [c[i] for i in range(4) if n[i] > .14]
    if ba is not None and d.get('_fond') is not None: C.append(cv2.cvtColor(np.uint8([[d['_fond']]]), cv2.COLOR_BGR2LAB)[0, 0].astype(np.float32))
    pe = pierre(r, f)
    if pe is not None: C.append(pe)
    if not C: return [], [], None
    D = np.min([np.linalg.norm((lab - c) * (.42, 1.1, 1.1), axis=2) for c in C], 0); D = cv2.GaussianBlur(np.clip(D / 15., 0, 1.6), (0, 0), 1.5); sombre = np.clip((62 - g) / 40, 0, 1); V = np.clip(np.maximum(D - .35, sombre * .5), 0, 1) * np.clip(O * 1.5 - .15, 0, 1)
    M = [a] + [m for m in _montants(r, a, b, s0 + .5, min(haut, s0 + 2.6)) if a + .12 < m < b - .12] + [b]; G = []
    for u0, u1 in zip(M[:-1], M[1:]):
        if u1 - u0 < .16: continue
        z = V[py(haut):py(s0 + .02), px(u0 + .03):px(u1 - .03)]
        if z.size < 100: continue
        q = z.mean(1) - .30; c = np.r_[0, np.cumsum(q)]; m = np.minimum.accumulate(c); k = int((c - m).argmax()); j = int(c[:k + 1].argmin())
        if k - j < .55 * ppm: continue
        cad = (np.minimum(D, 1.)[py(haut):py(s0 + .02), px(u0 + .03):px(u1 - .03)] < .30).mean(1); cad = cv2.blur(np.float32(cad)[:, None], (1, max(1, int(.035 * ppm)))).ravel(); n = len(cad)      # la vitre va jusqu'à la première traverse, au-dessus et en dessous
        while k < n - 1 and cad[k] < .72: k += 1
        while j > 0 and cad[j - 1] < .72: j -= 1
        yt, yb = haut - j / ppm, haut - k / ppm; G.append([u0, u1, yb, yt])
    # deux bandes de même hauteur séparées par un simple reflet : une seule vitre
    out = []
    for p in G:
        o = out[-1] if out else None
        if o and p[0] - o[1] < .05 and abs(p[2] - o[2]) < .16 and abs(p[3] - o[3]) < .16:
            x = px(p[0]); c0, c1 = lab[py(o[3]):py(o[2]), max(0, x - 2):x + 3].mean((0, 1)), np.minimum(1, 0); bar = V[py(o[3]):py(o[2]), max(0, x - int(.035 * ppm)):x + int(.035 * ppm) + 1].mean(0).min()
            if bar > .33: o[1] = p[1]; o[2], o[3] = min(o[2], p[2]), max(o[3], p[3]); continue
        out.append(p)
    H = cv2.Sobel(g, cv2.CV_32F, 0, 1)
    for p in out:                                                 # les bords se calent sur l'arête la plus franche à 9 cm près
        for i, sg in ((2, 0), (3, 0)):
            y = p[i]; ys = np.arange(y - .09, y + .091, 1. / ppm); e = [np.abs(H[min(py(v), H.shape[0] - 1), px(p[0] + .04):px(p[1] - .04)]).mean() if px(p[1] - .04) > px(p[0] + .04) else 0 for v in ys]; p[i] = float(ys[int(np.argmax(e))])
        p[0] += .025; p[1] -= .025
    out = [p for p in out if p[1] - p[0] > .2 and p[3] - p[2] > .45]; su = [q for q in f['seuils'] if a - .1 < q[0] < b + .1 and .6 < q[1] < 3.4]; bas = [p for p in out if p[2] < s0 + .24 and p[3] > s0 + 1.8 and .55 < p[1] - p[0] < 2.6]; P = []
    for u, w, y in su:
        k = min(bas, key=lambda p: abs((p[0] + p[1]) / 2 - u), default=None)
        if k is not None and abs((k[0] + k[1]) / 2 - u) < .9 and k not in P: P.append(k)
    if not P and bas:                                             # pas de seuil relevé : l'ouverture qui descend jusqu'au sol, de la largeur d'une porte
        v = [p for p in bas if .65 < p[1] - p[0] < 1.95]; P = [min(v, key=lambda p: abs((p[1] - p[0]) - .95) + .08 * abs((p[0] + p[1] - a - b) / 2))] if v else []
    return [p for p in out if p not in P], P, C[0]
