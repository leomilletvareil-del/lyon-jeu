"""Reconstruction : lumière aplanie, parties cachées recopiées d'un étage ou d'une travée visibles, fenêtres neutralisées pour la vue proche."""
from lecture import *

def bouche(im, m):
    """remplit par diffusion (pyramide) les pixels hors du masque m"""
    m = m.astype(np.float32); im = im.astype(np.float32)
    if m.min() > 0: return im
    if m.max() <= 0: return im
    pa, pb = [im * m[..., None]], [m]
    while min(pb[-1].shape) > 2: pa.append(cv2.resize(pa[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)); pb.append(cv2.resize(pb[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    c = pa[-1] / np.maximum(pb[-1], 1e-4)[..., None]
    if (pb[-1] < 1e-4).any(): c = np.where(pb[-1][..., None] < 1e-4, (im * m[..., None]).sum((0, 1)) / m.sum(), c)
    for x, y in zip(pa[-2::-1], pb[-2::-1]):
        c = cv2.resize(c, (y.shape[1], y.shape[0]), interpolation=cv2.INTER_LINEAR)
        if c.ndim == 2: c = c[..., None]
        t = np.clip(y / .35, 0, 1)[..., None]; c = c * (1 - t) + t * x / np.maximum(y, 1e-3)[..., None]
    return np.where(m[..., None] > .999, im, c).astype(np.float32)

def aplanit(c, mur, genre, ppm=PPM):
    """retire le dégradé lent de lumière (rue étroite sombre en bas, reflets) sans toucher aux changements de matière"""
    if mur.sum() < 400: return c
    k = 4; h, w = mur.shape; y, x = np.nonzero(mur[::k, ::k]); z = np.log(cv2.GaussianBlur(c, (0, 0), 2)[::k, ::k].max(2)[y, x].astype(np.float64) + 3)
    if len(z) < 60: return c
    Y, X = y * k / max(h, 1) - .5, x * k / max(w, 1) - .5; A = np.c_[np.ones(len(z)), Y, Y * Y, X]; p = np.ones(len(z)); lam = np.diag([0, .02, .05, .03]) * len(z)
    for _ in range(8):
        W = A * p[:, None]; t = np.linalg.solve(W.T @ A + lam, W.T @ z); r = z - A @ t; s = 1.48 * mdn(np.abs(r)) + 1e-3; p = 1 / (1 + (r / (1.5 * s)) ** 2)
    yy = np.arange(h) / max(h, 1) - .5; xx = np.arange(w) / max(w, 1) - .5
    g = (t[1] * yy + t[2] * yy ** 2)[:, None] + (t[3] * xx)[None]; m = float(mdn(g[mur])); g = np.clip((g - m) * (1. if genre == 'ombre' else .8), -1.1, .9)
    # en linéaire approché : même facteur sur les trois canaux
    return np.clip(c.astype(np.float32) * np.exp(-g)[..., None].astype(np.float32), 0, 255)

def degrade(c, mur, ppm):
    """remet les étages à la même lumière (bas des rues sombres), en une dimension : le mur propre est fait ailleurs, il ne s'agit que des fenêtres recopiées"""
    c = c.astype(np.float32); k = max(1, ppm // 2); l = np.log(c.max(2)[::2, ::2] + 6); m = mur[::2, ::2]; h = m.shape[0]; n = m.sum(1)
    if m.sum() < 200: return c
    v = np.where(n > 0, (l * m).sum(1) / np.maximum(n, 1), 0); s = 1.4 * ppm / 2; a, b = cv2.GaussianBlur((v * n).astype(np.float32)[:, None], (1, 0) if False else (1, int(s * 3) | 1), sigmaX=0, sigmaY=s)[:, 0], cv2.GaussianBlur(n.astype(np.float32)[:, None], (1, int(s * 3) | 1), sigmaX=0, sigmaY=s)[:, 0]
    r = np.median(l[m]); g = np.where(b > 1e-3, a / np.maximum(b, 1e-3) - r, 0); g = np.interp(np.arange(c.shape[0]) / 2, np.arange(h), np.clip(g, -.9, .5)); return np.clip(c * np.exp(-.85 * g)[:, None, None].astype(np.float32), 0, 255)
def recopie(c, bad, L, B, axe):
    """remplit les pixels cachés d'une bande (étage ou travée) avec la même zone d'une autre bande, fenêtres alignées"""
    if axe: c, bad = c.transpose(1, 0, 2), bad.T
    c, bad = c.copy(), bad.copy(); h = c.shape[0]; orig, ob = c.copy(), bad.copy(); poids = cv2.GaussianBlur(bad.astype(np.float32), (0, 0), 1.5)
    sale = [float(ob[max(0, int(a)):max(1, int(z))].mean()) for a, z in B]
    if not axe and len(L) > 2: sale[0] += .5                  # l'étage de comble n'est copié qu'en dernier recours
    for t, ((A, Z), (a, z)) in enumerate(zip(L, B)):
        i0, i1 = max(0, int(round(a))), min(h, int(round(z)))
        if i1 <= i0 or not bad[i0:i1].any(): continue
        y = np.arange(i0, i1)
        for s in sorted(range(len(L)), key=lambda s: (int(sale[s] * 8), abs(s - t), s)):
            if s == t or not bad[i0:i1].any(): continue
            (As, Zs), (as_, zs) = L[s], B[s]; r = (Zs - As) / (Z - A)
            if not .62 < r < 1.6: continue
            q = np.where(y < A, As - (A - y), np.where(y > Z, Zs + (y - Z), As + (y - A) * r)); ok = (q >= max(0, as_ - 4)) & (q < min(h - 1, zs + 4))
            i = np.clip(q.astype(int), 0, h - 2); fr = (q - i).astype(np.float32)[:, None, None]
            src = orig[i] * (1 - fr) + orig[i + 1] * fr; sb = ob[i] | ob[i + 1] | ~ok[:, None]
            n = bad[i0:i1] & ~sb
            if not n.any(): continue
            # raccord fondu et de même teinte : écart mesuré sur le mur visible des deux côtés
            com = ~ob[i0:i1] & ~sb
            d = np.zeros(3, np.float32)
            if com.sum() > 60: e = (orig[i0:i1] - src)[com]; d = np.clip(mdn0(e), -22, 22)
            fond = np.where(n, 1, np.where(com, np.clip(poids[i0:i1] * 2 - .6, 0, 1), 0))[..., None]
            c[i0:i1] = c[i0:i1] * (1 - fond) + (src + d) * fond; bad[i0:i1] &= ~n
    return (c.transpose(1, 0, 2), bad.T) if axe else (c, bad)

def grain(c, mur, ppm):
    """force du grain fin du mur (écart-type) à reposer sur les aplats"""
    if mur.sum() < 400: return None
    d = (c - cv2.GaussianBlur(c, (0, 0), .12 * ppm)).max(2)[cv2.erode(mur.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0]
    return float(np.clip(1.48 * mdn(np.abs(d)), .5, 6)) if len(d) > 50 else None
def pose_grain(c, m, g, force=1.):
    if g is None: return c
    h, w = m.shape; al_ = np.random.default_rng(h * 7919 + w); t = cv2.GaussianBlur(al_.standard_normal((h, w)).astype(np.float32), (0, 0), .8) * 2.2 + cv2.resize(al_.standard_normal((h // 6 + 1, w // 6 + 1)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * .6
    return c + (t * g * force * m.astype(np.float32))[..., None]

def matiere_mur(p, vis, ppm=PPM):
    h, w = vis.shape; q = cv2.resize((p[2] + p[11] * .5 - p[3] - p[8] - p[12] - p[4] - p[7] - p[10] * .6 - p[5] * .5).astype(np.float32), (w, h)); return (q > .45) & vis
def couleur(c, mur):
    """teinte du mur : médiane des pixels bien éclairés de la matière"""
    if mur.sum() < 80: return None
    z = c[mur].reshape(-1, 3)
    if len(z) > 40000: z = z[::len(z) // 40000]
    l = z.max(1); a, b = np.percentile(l, [35, 90]); return mdn0(z[(l >= a) & (l <= b)])

def refait(f, b, a, p, d, ppm=PPM):
    """a = apprete(f), p = probabilités, d = lit(…) -> dict(im, mur, teinte, vu : part visible, reste : zones encore vides)"""
    h, w = a['m'].shape; vis = ~a['cache']; mur = matiere_mur(p, vis, ppm)
    c, _ = corrige(a['g'], a['m'], a['cache'], a['omb'], a['genre'], mur); c = residu(c, mur, p, a, ppm)
    c = degrade(c, mur, ppm); T = couleur(c, mur)
    con = contour(f, w, h, ppm) > 0; lim = int(round((f['v1'] - d['rd']) * ppm)) if d['rd'] is not None else h
    bad = ~vis | arete(a['geo'], ppm) | taches(c, mur, vis, p, T, ppm); Ly = rangs_reguliers(d['ou'], 'r', 'y0', 'y1'); Lx = rangs_reguliers(d['ou'], 'c', 'x0', 'x1', .3)
    By = bornes(Ly, 0, lim); bad = intrus(c, bad, a['geo'], Ly, By, T, lim, ppm)
    vu = 1 - float((bad & con)[:max(1, lim)].mean() / max(1e-3, con[:max(1, lim)].mean()))
    b2 = bad.copy(); b2[lim:] = False
    if b2.any():
        if len(Ly) > 1: c, b2 = recopie(c, b2, Ly, bornes(Ly, 0, lim), False)
        if len(Lx) > 1 and b2.any(): c, b2 = recopie(c, b2, Lx, bornes(Lx, 0, w), True)
        if len(Ly) > 1 and b2.any(): c, b2 = recopie(c, b2, Ly, bornes(Ly, 0, lim), False)
    # restes : matière du mur
    reste = b2.copy(); bas = bad.copy(); bas[:lim] = False; vide = reste | bas
    if vide.any():
        src = mur & ~vide
        if src.sum() > 60:
            q = bouche(c, cv2.erode(src.astype(np.uint8), np.ones((3, 3), np.uint8)) if src.sum() > 4000 else src); t = cv2.GaussianBlur(vide.astype(np.float32), (0, 0), 1.2)[..., None]; t[vide] = 1
            c = c * (1 - t) + q * t; c = pose_grain(c, vide, grain(c, src, ppm))
        elif T is not None: c[vide] = T
    fen = [o for o in d['ou'] if not o['vu']]; mod = [o for o in d['ou'] if o['vu']]
    for o in fen:                                             # fenêtre attendue mais restée vide : on en recopie une vraie
        x0, x1, y0, y1 = [int(round(o[k])) for k in ('x0', 'x1', 'y0', 'y1')]
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, w), min(y1, h)
        if x1 - x0 < 3 or y1 - y0 < 3 or reste[y0:y1, x0:x1].mean() < .35 or not mod: continue
        m = min(mod, key=lambda q: abs((q['x1'] - q['x0']) - (x1 - x0)) + abs((q['y1'] - q['y0']) - (y1 - y0)) + 3 * abs(q['c'] - o['c'])); e = int(.18 * ppm)
        z = c[max(0, int(m['y0']) - e):int(m['y1']) + e, max(0, int(m['x0']) - e):int(m['x1']) + e]
        if min(z.shape[:2]) < 4: continue
        X0, Y0, X1, Y1 = max(0, x0 - e), max(0, y0 - e), min(w, x1 + e), min(h, y1 + e); c[Y0:Y1, X0:X1] = cv2.resize(z, (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)
    return dict(im=np.clip(c, 0, 255), mur=mur & ~bad, T=T, vu=vu, con=con, lim=lim, bad=bad, vide=vide, Ly=Ly, Lx=Lx)

def arete(geo, ppm):
    """40 cm de plus au-dessus de la partie cachée : la carte des toits est au demi-mètre, l'arête claire du toit d'en face déborde"""
    if not geo.any(): return geo
    k = int(.4 * ppm); return cv2.dilate(geo.astype(np.uint8), np.ones((k + 1, 3), np.uint8), anchor=(1, 0)) > 0
def residu(c, mur, p, a, ppm):
    """ombres non prévues par la géométrie (cheminées, corniches, arbres) : taches sombres sur la matière du mur, éclaircies"""
    if a['genre'] == 'ombre' or mur.sum() < 2000: return c
    y = np.log(cv2.GaussianBlur(c, (0, 0), 1.2).max(2).astype(np.float32) + 4); ref = np.percentile(y[mur], 70); h, w = mur.shape
    fen = cv2.resize((p[3] + p[8] + p[12] + p[4] + p[7]).astype(np.float32), (w, h)) > .3
    s = (y < ref - .55) & ~a['cache'] & ~fen; s = cv2.morphologyEx(s.astype(np.uint8), cv2.MORPH_OPEN, np.ones((int(.22 * ppm) | 1,) * 2, np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(s); g = [k for k in range(1, n) if st[k, 4] > .35 * ppm * ppm]
    if not g: return c
    s = np.isin(lab, g); som = s & (cv2.erode(s.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
    if som.sum() < 40: return c
    # les vitres prises dans l'ombre suivent aussi : fermeture
    L = mil(c.astype(np.float32)); r = np.clip(mdn0(L[mur & (y > ref - .2)]) / np.maximum(mdn0(L[som]), 1e-4), 1, 9)
    m = cv2.GaussianBlur(s.astype(np.float32), (0, 0), 1.2)[..., None]; return np.clip(mil(L * (1 + (r - 1) * m), True), 0, 255).astype(np.uint8)

def taches(c, mur, vis, p, T, ppm):
    """corps étrangers restés devant le mur (cheminée, grue, toit non modélisé) : grandes taches de couleur sans rapport avec le mur, hors fenêtres"""
    h, w = vis.shape; out = np.zeros((h, w), bool)
    if T is None: return out
    fen = cv2.resize((p[3] + p[8] + p[12] + p[4] + p[7] + p[10] + p[6]).astype(np.float32), (w, h)) > .3
    lab_ = cv2.cvtColor(np.clip(cv2.GaussianBlur(c, (0, 0), 1.5), 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32); t = cv2.cvtColor(np.uint8([[np.clip(T, 0, 255)]]), cv2.COLOR_BGR2LAB).astype(np.float32)[0, 0]
    e = np.hypot(lab_[..., 1] - t[1], lab_[..., 2] - t[2]); s = (e > 17) & vis & ~fen; s = cv2.morphologyEx(s.astype(np.uint8), cv2.MORPH_OPEN, np.ones((int(.35 * ppm) | 1,) * 2, np.uint8))
    n, L, st, _ = cv2.connectedComponentsWithStats(s)
    for k in range(1, n):
        if st[k, 4] > 1.3 * ppm * ppm and st[k, 4] < .4 * h * w: out |= L == k
    return cv2.dilate(out.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0 if out.any() else out

def intrus(c, bad, geo, Ly, By, T, lim, ppm):
    """cheminées et souches qui dépassent du toit d'en face : dans les 3 m au-dessus de la zone cachée, ce qui ne ressemble à aucun autre étage"""
    if not geo.any() or len(Ly) < 2 or T is None: return bad
    h, w = bad.shape; g = cv2.blur(np.clip(c, 0, 255), (7, 7)).astype(np.float32); z = geo.astype(np.uint8); k = int(4.2 * ppm)
    haut = cv2.dilate(z, np.ones((2 * k + 1, int(.6 * ppm) | 1), np.uint8)); pres = (haut > 0) & ~bad
    if not pres.any(): return bad
    ecart = np.full((h, w), 1e3, np.float32); fait = np.zeros((h, w), np.uint8)
    for (A, Z), (a, z_) in zip(Ly, By):
        i0, i1 = max(0, int(a)), min(h, int(z_))
        if i1 <= i0 or not pres[i0:i1].any(): continue
        y = np.arange(i0, i1)
        for (As, Zs), (as_, zs) in zip(Ly, By):
            if As == A: continue
            r = (Zs - As) / (Z - A); q = np.where(y < A, As - (A - y), np.where(y > Z, Zs + (y - Z), As + (y - A) * r)).astype(int); ok = (q >= max(0, as_ - 3)) & (q < min(h, zs + 3)); q = np.clip(q, 0, h - 1)
            v = ok[:, None] & ~bad[q]; e = np.abs(g[q] - g[i0:i1]).max(2); e[~v] = 1e3; ecart[i0:i1] = np.minimum(ecart[i0:i1], e); fait[i0:i1] += v
    ecart = cv2.erode(ecart, np.ones((3, 3), np.uint8)); s = pres & (fait > 0) & (ecart > .085 * float(np.max(T)) + 4); s = cv2.morphologyEx(s.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(s, np.ones((int(.35 * ppm) | 1, int(.2 * ppm) | 1), np.uint8))); touche = np.unique(lab[cv2.dilate(z, np.ones((int(1.0 * ppm) | 1, 9), np.uint8)) > 0]); ajout = np.isin(lab, [t for t in touche if t > 0 and st[t, 4] > .15 * ppm * ppm])
    if ajout.mean() > .3: return bad
    # tout ce qui est sous l'intrus jusqu'au toit part avec lui
    out = bad | ajout; som = np.where(ajout.any(0), ajout.argmax(0), h)
    for x in np.nonzero(som < h)[0]:
        q = np.nonzero(z[som[x]:, x])[0]
        if len(q) and q[0] < 4.5 * ppm: out[som[x]:som[x] + q[0] + 1, x] = True
    return cv2.dilate(out.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
def parasites(c, m, T, lim, ppm):
    """restes de balcons, volets, cheminées, enseignes : taches qui tranchent sur le mur ; la toiture (en haut) et les grands changements de matière restent"""
    h, w = m.shape; g = cv2.GaussianBlur(np.clip(c, 0, 255), (0, 0), .07 * ppm).astype(np.float32); l = g.max(2); t = float(np.max(T)); k = int(.24 * ppm) | 1
    d = np.abs(g / np.maximum(l, 1)[..., None] - np.float32(T) / t).max(2)
    s = ((l < .56 * t) | (l > 1.34 * t) | (d > .13)) & ~m; s = cv2.morphologyEx(s.astype(np.uint8), cv2.MORPH_OPEN, np.ones((k, k), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(s); out = np.zeros((h, w), bool)
    for i in range(1, n):
        x, y, ww, hh, a = st[i]
        if y < .35 * ppm or y > lim or a > .1 * w * lim or a < .06 * ppm * ppm: continue
        if ww < 3 * ppm and x + ww > w - 2 and hh > .5 * lim or x < 2 and hh > .5 * lim: continue      # arête de l'immeuble
        out |= lab == i
    return cv2.dilate(out.astype(np.uint8), np.ones((k, k), np.uint8)) > 0
def sans_taches(z, T, y0, lim, ppm, force=.75):
    """atténue les grandes taches (coulures, restes flous) sans toucher aux bandes horizontales ni aux pilastres : on ne garde du flou que ce qui est commun à toute une ligne ou à toute une colonne"""
    if lim - y0 < ppm or z.shape[1] < ppm: return z
    c = z[y0:lim]; k = max(1, int(ppm // 4)); h, w = c.shape[:2]; p_ = cv2.resize(c, (max(2, w // k), max(2, h // k)), interpolation=cv2.INTER_AREA); L = np.log(cv2.GaussianBlur(p_, (0, 0), .32 * ppm / k, borderType=cv2.BORDER_REPLICATE) + 6)
    lig = np.median(L, 1, keepdims=True); R_ = L - lig; col = np.median(R_, 0, keepdims=True); t = R_ - col; t = cv2.resize(t.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
    b = np.clip(np.minimum(np.arange(h), 99) / (.5 * ppm), 0, 1)[:, None, None] if y0 else 1.
    o = z.copy(); o[y0:lim] = np.clip((c + 6) * np.exp(-force * b * np.clip(t, -1.2, .8)) - 6, 0, 255); return o
def neutralise(f, r, d, p, ppm=PPM):
    """vue proche : le mur seul, sans vitres, volets, garde-corps ni balcons (la 3D les pose)"""
    c = r['im']; yc = d.get('comble', 0); h, w = c.shape[:2]; m = np.zeros((h, w), np.uint8); e = .05 * ppm
    for o in d['ou']:
        x0, x1, y0, y1 = o['x0'] - e, o['x1'] + e, o['y0'] - e, o['y1'] + e
        if o['b'] == 'balconnet': cv2.rectangle(m, (int(x0 - .35 * ppm), int(y1 - .9 * ppm)), (int(x1 + .35 * ppm), int(y1 + .55 * ppm)), 255, -1)
        elif o['b'] == 'garde': y1 += .22 * ppm
        cv2.rectangle(m, (int(x0), int(y0)), (int(np.ceil(x1)), int(np.ceil(y1))), 255, -1)
    for l in d['li']:
        if l[0] == 'balcon': y = (f['v1'] - l[1]) * ppm - (l[7] * ppm / 2 if l[7] else 0); cv2.rectangle(m, (int(l[2] * ppm - 4), int(y - .15 * ppm)), (int(l[3] * ppm + 4), int(y + 1.3 * ppm)), 255, -1)
    q = cv2.resize(p[7].astype(np.float32), (w, h)) > .45; q &= ~r['bad']; m[cv2.dilate(q.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = 255
    m[r['lim']:] = np.where(r['bad'][r['lim']:], 0, m[r['lim']:]); ok = m == 0; T = r['T'] if r['T'] is not None else mdn0(c.reshape(-1, 3))
    # source : le mur alentour, sans les noirs qui bavent
    l = c.max(2); pres = cv2.dilate(m, np.ones((int(.5 * ppm) | 1,) * 2, np.uint8)) > 0; sombre = pres & (cv2.GaussianBlur(l, (0, 0), 1) < .55 * T.max()); sombre[r['lim']:] = False; sombre[:yc] = False; par = parasites(c, m > 0, T, r['lim'], ppm); par[:yc] = False
    ok &= ~(cv2.dilate(sombre.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & ~par; src = cv2.erode((r['mur'] & ok).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; src[:yc] = ok[:yc]
    if src.sum() < .06 * ok.size: src = ok & (l > .6 * T.max())
    if src.sum() < 50: return np.broadcast_to(T, c.shape).astype(np.float32).copy()
    q = bouche(c, src); t = cv2.GaussianBlur((~ok).astype(np.float32), (0, 0), .8)[..., None]; t[~ok] = 1
    z = sans_taches(c * (1 - t) + q * t, T, yc, r['lim'], ppm); return pose_grain(z, ~ok, grain(c, r['mur'] & ok, ppm), .8)
