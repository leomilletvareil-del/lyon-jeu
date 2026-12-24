"""Lecture de l'architecture : réseau de segmentation de façades + analyse géométrique (étages, travées)."""
from lumiere import *
CL = ['inconnu', 'fond', 'mur', 'fenetre', 'porte', 'corniche', 'appui', 'balcon', 'volet', 'deco', 'moulure', 'pilastre', 'boutique']
# d'après l'essai sur nos façades : 3 fenêtre, 4 porte, 5 fronton/linteau, 6 appui, 7 garde-corps, 8 volet fermé, 9 décor, 10 bandeau/corniche, 11 pilastre, 12 vitrine
_net = None
class Vino:
    """le même réseau par OpenVINO (Apache 2.0), deux fois plus rapide sur ce processeur (calcul en bf16) ; pip install --target /home/claude/raw/eq_photo/py_ov openvino"""
    def __init__(s):
        sys.path.append(EQ + 'py_ov'); import openvino as ov
        bf = any(m in open('/proc/cpuinfo').read() for m in ('avx512_bf16', 'amx_bf16'))       # calcul en 16 bits seulement là où le processeur sait le faire
        c = ov.Core(); s.q = c.compile_model(c.read_model(EQ + 'modeles/cmp3.onnx'), 'CPU', {'INFERENCE_NUM_THREADS': 1, 'NUM_STREAMS': 1, 'INFERENCE_PRECISION_HINT': 'bf16' if bf else 'f32', 'CPU_RUNTIME_CACHE_CAPACITY': int(os.environ.get('OVC', 20000))}).create_infer_request()
    def run(s, _, e): s.q.infer({'x': np.ascontiguousarray(e['x'])}); return [s.q.get_output_tensor(0).data.copy()]
def net():
    global _net
    if _net is None:
        try: _net = Vino()
        except Exception as x:
            print('OpenVINO absent, ONNX Runtime à la place :', x, flush=True); import onnxruntime as ort
            o = ort.SessionOptions(); o.intra_op_num_threads = 1; o.enable_mem_pattern = False; o.enable_cpu_mem_arena = False; _net = ort.InferenceSession(EQ + 'modeles/cmp3.onnx', o, providers=['CPUExecutionProvider'])
    return _net
MOY, ECT = np.array([.485, .456, .406], np.float32), np.array([.229, .224, .225], np.float32)
def segmente(n, ppm, s=24, miroir=False, carre=None):
    """probabilités (13, h/4, w/4) à l'échelle s px/m, par morceaux recouvrants"""
    h, w = n.shape[:2]; Hn = max(64, int(round(h / ppm * s / 32)) * 32); Wn = max(64, int(round(w / ppm * s / 32)) * 32)
    if carre: Hn = Wn = carre
    x = cv2.resize(n, (Wn, Hn), interpolation=cv2.INTER_AREA if s < ppm else cv2.INTER_CUBIC)
    x = ((cv2.cvtColor(x, cv2.COLOR_BGR2RGB).astype(np.float32) / 255 - MOY) / ECT).transpose(2, 0, 1)[None]
    acc = np.zeros((13, Hn // 4, Wn // 4), np.float32); pds = np.zeros((1, Hn // 4, Wn // 4), np.float32); T = 640; pas = 448
    xs = [0] if Wn <= T else list(range(0, Wn - T, pas)) + [Wn - T]; ys = [0] if Hn <= T + 128 else list(range(0, Hn - T, pas)) + [Hn - T]
    for y0 in ys:
        for x0 in xs:
            z = x[:, :, y0:y0 + (T if len(ys) > 1 else Hn), x0:x0 + T]
            r = net().run(None, {'x': z})[0][0]
            if miroir: r = (r + net().run(None, {'x': np.ascontiguousarray(z[..., ::-1])})[0][0][..., ::-1]) / 2
            r = np.exp(r - r.max(0)); r /= r.sum(0); p = np.minimum(np.minimum(np.arange(r.shape[2]) + 1, np.arange(r.shape[2])[::-1] + 1), 24)[None, None].astype(np.float32) if len(xs) > 1 else np.ones((1, 1, r.shape[2]), np.float32)
            a, b = y0 // 4, x0 // 4; acc[:, a:a + r.shape[1], b:b + r.shape[2]] += r * p; pds[:, a:a + r.shape[1], b:b + r.shape[2]] += p
    return acc / pds

def segmente_vu(n, vis, ppm, s):
    """comme segmente(), sur la seule partie visible du mur (le reste coûterait autant pour rien)"""
    h, w = vis.shape; l, c = np.nonzero(vis.mean(1) > .08)[0], np.nonzero(vis.mean(0) > .08)[0]; m = int(.5 * ppm)
    if len(l) < 4 or len(c) < 4: return segmente(n, ppm, s)
    y0, y1, x0, x1 = max(0, l[0] - m), min(h, l[-1] + 1 + m), max(0, c[0] - m), min(w, c[-1] + 1 + m)
    if (y1 - y0) * (x1 - x0) > .86 * h * w: return segmente(n, ppm, s)
    q = segmente(n[y0:y1, x0:x1], ppm, s); ky, kx = q.shape[1] / (y1 - y0), q.shape[2] / (x1 - x0); H, W = max(q.shape[1], int(round(h * ky))), max(q.shape[2], int(round(w * kx))); a, b = min(int(round(y0 * ky)), H - q.shape[1]), min(int(round(x0 * kx)), W - q.shape[2])
    P = np.zeros((q.shape[0], H, W), np.float32); P[0] = 1; P[:, a:a + q.shape[1], b:b + q.shape[2]] = q; return P

def devine(n, vis, ppm):
    """lecture sans réseau, pour les murs sur cour : une fenêtre est une tache sombre plus étroite que 1,7 m au milieu d'un mur plus clair -> mêmes 13 classes, seules « mur » et « fenêtre » sont remplies"""
    h, w = vis.shape; k = 8. / ppm; H, W = max(4, int(round(h * k))), max(4, int(round(w * k))); g = cv2.resize(n, (W, H), interpolation=cv2.INTER_AREA).max(2); v = cv2.resize(vis.astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST) > 0
    g[~v] = 0; m = cv2.dilate(g, np.ones((15, 13), np.uint8)); g2 = np.where(v, g, m).astype(np.uint8); l = np.log(cv2.GaussianBlur(g2, (0, 0), .8).astype(np.float32) + 12)
    q = np.exp(l) - 12; q = np.clip(q, 0, 255).astype(np.uint8); f1, f2 = cv2.morphologyEx(q, cv2.MORPH_CLOSE, np.ones((1, 13), np.uint8)), cv2.morphologyEx(q, cv2.MORPH_CLOSE, np.ones((19, 1), np.uint8)); t = np.log(np.minimum(f1, f2).astype(np.float32) + 12) - l      # creux sombres bordés à gauche et à droite, en haut et en bas
    P = np.zeros((13, H, W), np.float32); P[3] = np.clip((t - .22) / .4, 0, 1) * v; P[2] = np.clip(1 - 1.6 * P[3], 0, 1) * v; P[0] = 1 - P[2] - P[3]; return P

# ---------- segments utiles
def _rects(PW, vis, ppm, seuil=.42):
    """composantes « fenêtre » -> rectangles (x0,x1,y0,y1 en px, remplissage, surface visible)"""
    M = ((PW > seuil) & vis).astype(np.uint8); M = cv2.morphologyEx(M, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(M, connectivity=4); out = []
    for k in range(1, n):
        x, y, w, h, a = st[k]
        if a < .22 * ppm * ppm or w < .3 * ppm or h < .35 * ppm: continue
        c = lab[y:y + h, x:x + w] == k; px, py = c.sum(0), c.sum(1); wx = np.nonzero(px > .42 * np.percentile(px, 85))[0]; wy = np.nonzero(py > .42 * np.percentile(py, 85))[0]
        x0, x1, y0, y1 = x + wx[0], x + wx[-1] + 1, y + wy[0], y + wy[-1] + 1
        # deux fenêtres collées : coupe aux creux du profil
        coupe = [x0]; prof = px[wx[0]:wx[-1] + 1]
        if x1 - x0 > 2.0 * ppm:
            s = np.convolve(prof, np.ones(3) / 3, 'same'); t = int(.55 * ppm); i = t
            while i < len(s) - t:
                j = i + int(np.argmin(s[i:i + t])); g_, d_ = s[max(0, j - 2 * t):j + 1].max(), s[j:j + 2 * t].max()
                if s[j] < .62 * min(g_, d_) and x0 + j - coupe[-1] >= t: coupe.append(x0 + j)
                i += t
        coupe.append(x1)
        # deux étages collés
        cy = [y0]; prof = py[wy[0]:wy[-1] + 1]
        if y1 - y0 > 3.3 * ppm:
            s = np.convolve(prof, np.ones(3) / 3, 'same'); t = int(1.1 * ppm); z = s[t:-t]
            if len(z) and z.min() < .6 * np.percentile(s, 80): cy.append(y0 + t + int(z.argmin()))
        cy.append(y1)
        for a0, a1 in zip(coupe[:-1], coupe[1:]):
            for b0, b1 in zip(cy[:-1], cy[1:]):
                r = PW[b0:b1, a0:a1]
                if a1 - a0 >= .3 * ppm and b1 - b0 >= .35 * ppm: out.append([a0, a1, b0, b1, float((r > seuil).mean()), float(r.mean())])
    return np.array(out, float).reshape(-1, 6)
def _coupes(R_, vis, ppm):
    """pour chaque rectangle : bord (gauche, droite, haut, bas) touchant une zone cachée ou le bord du mur -> position inconnue"""
    h, w = vis.shape; e = max(2, int(.4 * ppm)); C = np.zeros((len(R_), 4), bool)
    for i, r in enumerate(R_):
        x0, x1, y0, y1 = [int(v) for v in r[:4]]
        for k, z in enumerate((vis[y0:y1, max(0, x0 - e):x0], vis[y0:y1, x1:x1 + e], vis[max(0, y0 - e):y0, x0:x1], vis[y1:y1 + e, x0:x1])): C[i, k] = z.size == 0 or z.mean() < .7
    return C
def _grappes(a, b, poids, rec=.5, ca=None, cb=None):
    """regroupe des intervalles qui se recouvrent -> liste de listes d'indices, triée"""
    ordre = np.argsort(-poids); G = []
    for i in ordre:
        best, bv = None, rec
        for g in G:
            r = (min(b[i], g['b']) - max(a[i], g['a'])) / max(1e-6, min(b[i] - a[i], g['b'] - g['a']))
            if r > bv: best, bv = g, r
        if best is None: G.append(dict(a=a[i], b=b[i], i=[i]))
        else:
            best['i'].append(i); k = np.array(best['i']); ka = k if ca is None or ca[k].all() else k[~ca[k]]; kb = k if cb is None or cb[k].all() else k[~cb[k]]; best['a'], best['b'] = np.average(a[ka], weights=poids[ka]), np.average(b[kb], weights=poids[kb])
    for g in G: k = g['i']; g['ca'] = ca is not None and bool(ca[k].all()); g['cb'] = cb is not None and bool(cb[k].all())
    G.sort(key=lambda g: g['a']); return G
def _pic(prof, x, r, prior=.5):
    """meilleure position d'arête près de x (px) dans un profil de gradient"""
    a, b = max(1, int(round(x - r))), min(len(prof) - 2, int(round(x + r)))
    if b <= a: return x
    i = np.arange(a, b + 1); s = prof[a:b + 1] * np.exp(-((i - x) / r) ** 2 * prior * 2); k = int(s.argmax())
    if s[k] < 1.35 * mdn(prof[a:b + 1]) + 1e-6: return x
    j = a + k; g, m, d = prof[j - 1], prof[j], prof[j + 1]; q = g - 2 * m + d
    return j + (float(np.clip(.5 * (g - d) / q, -.5, .5)) if q < 0 else 0)

def hauteur_rdc(f, b, p, vis, rangs, W8, ppm):
    """altitude du haut du rez-de-chaussée ; None si le mur ne touche pas le sol"""
    s = f['sol'] or (f['v0'], f['v0']); bas = max(f['v0'], min(max(s), f['v0'] + 6)); 
    if f['v0'] - max(s) > 1.5: return None, bas
    typ = dict(haussmann=4.3, classique=4.0, canut=4.0, renaissance=3.6, art_deco=3.8, moderne=3.3, contemporain=3.4)[b['style']]
    H = f['v1'] - bas
    if H < typ + 1.6: return min(f['v1'], bas + max(2.4, min(typ, H))), bas
    h = p.shape[1]; y2p = lambda y: (f['v1'] - y) * ppm
    h = p.shape[1]; cible = bas + typ
    a, z = max(0, int(y2p(bas + 6.5))), int(y2p(bas + 1.0)); ph = p[12] + p[4]; vz = vis[a:z]; nz = np.maximum(vz.sum(1), 1); ok = vz.mean(1) > .3 if z > a else np.zeros(0)
    bd = np.where(ok, (p[10][a:z] * vz).sum(1) / nz, 0) if z - a > 4 else np.zeros(0)
    crete = [f['v1'] - (a + i) / ppm for i in range(1, len(bd) - 1) if bd[i] > .33 and bd[i] >= bd[i - 1] and bd[i] > bd[i + 1]]
    vit = np.where(ok, (ph[a:z] * vz).sum(1) / nz, 0) if z - a > 4 else np.zeros(1)
    if vit.max() > .28: cible = float(np.clip(f['v1'] - (a + np.nonzero(vit > .5 * vit.max())[0][0]) / ppm + .4, bas + 2.8, bas + 5.4))
    ry = [(f['v1'] - r[0] / ppm, f['v1'] - r[1] / ppm, r[2]) for r in rangs]                 # (haut, bas, régulier)
    prem = [r for r in ry if r[2] and bas + 2.9 < r[1] < bas + 7.2]
    if prem:
        yb = min(r[1] for r in prem); prox = [c for c in crete if yb - 1.5 < c < yb - .05]
        if yb - cible > 2.6 and vit.max() > .28: pass                        # un étage manque entre les vitrines et ce rang
        else: cible = max(prox) if prox else yb - (.35 if yb - bas < 4 else .6)
    elif crete: 
        c = min(crete, key=lambda c: abs(c - cible)); cible = c if abs(c - cible) < 1.2 else cible
    cible = float(np.clip(cible, bas + (3.2 if f['boutiques'] or b['style'] not in ('moderne', 'contemporain') else 2.8), bas + 6.2))
    for yh, yb, reg in ry:                                    # ne pas couper un rang de fenêtres
        if reg and yb - .2 < cible < yh + .15: cible = yb - .3 if yb - .3 > bas + 2.75 else yh + .35
    return float(min(cible, f['v1'])), bas

def lit(f, b, n, vis, p, ppm=PPM):
    """n = image normalisée, vis = pixels du mur visibles, p = probabilités -> description (mètres, repère u / y)"""
    h, w = vis.shape; P8 = 8; w8, h8 = max(4, int(round(f['L'] * P8))), max(4, int(round((f['v1'] - f['v0']) * P8)))
    p = np.stack([cv2.resize(c, (w8, h8), interpolation=cv2.INTER_LINEAR) for c in p]); v8 = cv2.resize(vis.astype(np.uint8), (w8, h8), interpolation=cv2.INTER_NEAREST) > 0
    kx, ky = w8 / f['L'], h8 / (f['v1'] - f['v0'])
    PW = p[3] + p[8] + .6 * p[4] + .55 * p[12] + .25 * p[7] * (p[3] > .15)
    R_ = _rects(PW, v8, P8); L, H = f['L'], f['v1'] - f['v0']
    # rangs provisoires (px à 8/m)
    pds = (R_[:, 1] - R_[:, 0]) * (R_[:, 3] - R_[:, 2]) * R_[:, 5] if len(R_) else np.zeros(0)
    C_ = _coupes(R_, v8, P8)
    Gy = _grappes(R_[:, 2], R_[:, 3], pds, .5, C_[:, 2], C_[:, 3]) if len(R_) else []
    nmax = max((len(g['i']) for g in Gy), default=0)
    y_rd, bas = hauteur_rdc(f, b, p, v8, [(g['a'], g['b'], len(g['i']) >= .55 * nmax and not g['cb']) for g in Gy], w8, P8)
    lim = (f['v1'] - y_rd) * P8 if y_rd is not None else h8 - .3 * P8
    if len(R_): k = (R_[:, 2] + R_[:, 3]) / 2 < lim; R_, pds, C_ = R_[k], pds[k], C_[k]
    d = dict(rd=y_rd, bas=bas, ou=[], li=[], rangs=[], cols=[], conf=0., cel=None)
    if len(R_) == 0: d['li'] = filants(f, p, v8, P8, d, n, vis, ppm); return d
    Gy = _grappes(R_[:, 2], R_[:, 3], pds, .5, C_[:, 2], C_[:, 3])
    grand = max((g['b'] - g['a'] for g in Gy), default=0); petit = [g for k, g in enumerate(Gy) if g['b'] - g['a'] < .62 * P8 and k > 0 and grand > 1.2 * P8]
    if petit:                                                  # liserés entre deux étages : ni fenêtres ni jours
        k = np.ones(len(R_), bool); k[[i for g in petit for i in g['i']]] = False; R_, pds, C_ = R_[k], pds[k], C_[k]
        if len(R_) == 0: d['li'] = filants(f, p, v8, P8, d, n, vis, ppm); return d
        Gy = _grappes(R_[:, 2], R_[:, 3], pds, .5, C_[:, 2], C_[:, 3])
    Gx = _grappes(R_[:, 0], R_[:, 1], pds, .55, C_[:, 0], C_[:, 1])
    # rang ou travée toujours coupés : dimension reprise des voisins complets
    for G, bord in ((Gy, h8), (Gx, w8)):
        plein = [g['b'] - g['a'] for g in G if not g['ca'] and not g['cb']]; t = float(mdn(plein)) if plein else (1.9 if G is Gy else 1.1) * P8
        for g in G:
            if G is Gy and len(plein) > 1 and not g['cb'] and g['b'] - g['a'] < .78 * t:                   # rang bien plus bas que les autres, au ras d'un toit voisin : c'est lui qui le coupe
                z = np.concatenate([v8[int(g['b']) + 1:int(g['a'] + t) + 1, int(R_[i, 0]):int(R_[i, 1]) + 1].ravel() for i in g['i']]); g['cb'] = z.size > 0 and z.mean() < .6
            if g['cb'] and not g['ca'] and g['b'] - g['a'] < t: g['b'] = g['a'] + t; g['ext'] = 1
            elif g['ca'] and not g['cb'] and g['b'] - g['a'] < t and g['a'] > 1 * P8: g['a'] = g['b'] - t; g['ext'] = 1
    # arêtes fines : gradients de l'image normalisée, moyennés par rang et par colonne
    q = ppm / P8; gy = np.abs(cv2.Sobel(cv2.GaussianBlur(n, (3, 3), 0).max(2).astype(np.float32), cv2.CV_32F, 0, 1)); gx = np.abs(cv2.Sobel(cv2.GaussianBlur(n, (3, 3), 0).max(2).astype(np.float32), cv2.CV_32F, 1, 0)); gx[~vis] = 0; gy[~vis] = 0
    rx, ry = ppm / kx, ppm / ky; r = .22 * ppm
    ou = []
    for iy, g in enumerate(Gy):
        k = g['i']; prof = np.zeros(h, np.float32)
        for i in k:
            a, z = int(R_[i, 0] * w / w8), int(R_[i, 1] * w / w8) + 1; prof += np.minimum(gy[:, a:z], 160).mean(1)
        e_ = g.get('ext'); g['A'] = g['a'] * h / h8 if e_ and g['ca'] else _pic(prof, g['a'] * h / h8, r); g['B'] = g['b'] * h / h8 if e_ and g['cb'] else _pic(prof, g['b'] * h / h8, r)
    for g in Gx:
        k = g['i']; prof = np.zeros(w, np.float32)
        for i in k:
            a, z = int(R_[i, 2] * h / h8), int(R_[i, 3] * h / h8) + 1; prof += np.minimum(gx[a:z], 160).mean(0)
        e_ = g.get('ext'); g['A'] = g['a'] * w / w8 if e_ and g['ca'] else _pic(prof, g['a'] * w / w8, r); g['B'] = g['b'] * w / w8 if e_ and g['cb'] else _pic(prof, g['b'] * w / w8, r)
    ix = {i: c for c, g in enumerate(Gx) for i in g['i']}; iy_ = {i: c for c, g in enumerate(Gy) for i in g['i']}
    for i in range(len(R_)):
        g, c = Gy[iy_[i]], Gx[ix[i]]; x0, x1, y0, y1 = R_[i, 0] * w / w8, R_[i, 1] * w / w8, R_[i, 2] * h / h8, R_[i, 3] * h / h8
        t = .3 * ppm                                          # la grille l'emporte si elle est proche ; sinon la mesure propre à la fenêtre
        cx0, cx1, cy0, cy1 = C_[i]; X0 = c['A'] if cx0 or abs(x0 - c['A']) < t else _pic(np.minimum(gx[int(y0):int(y1) + 1], 160).mean(0), x0, r); X1 = c['B'] if cx1 or abs(x1 - c['B']) < t else _pic(np.minimum(gx[int(y0):int(y1) + 1], 160).mean(0), x1, r)
        Y0 = g['A'] if cy0 or abs(y0 - g['A']) < t else _pic(np.minimum(gy[:, int(x0):int(x1) + 1], 160).mean(1), y0, r); Y1 = g['B'] if cy1 or abs(y1 - g['B']) < t else _pic(np.minimum(gy[:, int(x0):int(x1) + 1], 160).mean(1), y1, r)
        if X1 - X0 < .28 * ppm or Y1 - Y0 < .3 * ppm: continue
        vu = v8[int(Y0 * h8 / h):int(Y1 * h8 / h) + 1, int(X0 * w8 / w):int(X1 * w8 / w) + 1].mean()
        if len(g['i']) == 1 and len(c['i']) == 1 and C_[i].sum() >= 1 and len(R_) > 4: continue            # bribe isolée dans un feuillage
        ou.append(dict(x0=X0, x1=X1, y0=Y0, y1=Y1, r=iy_[i], c=ix[i], vu=int(vu > .7), s=R_[i, 5]))
    # fenêtre rognée par un obstacle (cheminée, enseigne) : elle reprend la hauteur de son rang et la largeur de sa travée
    for o in ou:
        hr = [q['y1'] - q['y0'] for q in ou if q['r'] == o['r'] and q is not o]; hc = [q['y1'] - q['y0'] for q in ou if q['c'] == o['c'] and q is not o]; lc = [q['x1'] - q['x0'] for q in ou if q['c'] == o['c'] and q is not o]; g, c = Gy[o['r']], Gx[o['c']]
        if len(hr) > 1 and o['y1'] - o['y0'] < .62 * mdn(hr) and (not hc or mdn(hc) > .7 * mdn(hr)) and g['B'] - g['A'] > .8 * mdn(hr): o['y0'], o['y1'] = g['A'], g['B']
        if len(lc) > 1 and o['x1'] - o['x0'] < .62 * mdn(lc) and c['B'] - c['A'] > .8 * mdn(lc): o['x0'], o['x1'] = c['A'], c['B']
    # petites taches isolées (seules de leur travée) au milieu d'un rang de vraies fenêtres
    nc = {}; 
    for o in ou: nc[o['c']] = nc.get(o['c'], 0) + 1
    for r_ in {o['r'] for o in ou}:
        L_ = [o for o in ou if o['r'] == r_]
        if len(L_) > 3: mw, mh = mdn([o['x1'] - o['x0'] for o in L_]), mdn([o['y1'] - o['y0'] for o in L_]); ou = [o for o in ou if o['r'] != r_ or nc[o['c']] > 1 or (o['x1'] - o['x0'] > .62 * mw and o['y1'] - o['y0'] > .5 * mh)]
    # deux étages soudés en une seule ouverture (stores, balcons, ombres) : une fenêtre par rang des travées voisines
    hm = mdn([o['y1'] - o['y0'] for o in ou]) if len(ou) > 4 else 0
    for o in [o for o in ou if hm and o['y1'] - o['y0'] > max(1.6 * hm, 2.6 * ppm)]:
        L_ = [(r_, mdn([q['y0'] for q in v]), mdn([q['y1'] for q in v])) for r_ in {q['r'] for q in ou} for v in [[q for q in ou if q['r'] == r_ and q is not o]] if len(v) > 1]
        L_ = [(r_, a_, b_) for r_, a_, b_ in L_ if b_ - a_ < 1.4 * hm and min(o['y1'], b_) - max(o['y0'], a_) > .6 * (b_ - a_)]
        if len(L_) > 1: ou = [q for q in ou if q is not o] + [dict(o, r=r_, y0=a_, y1=b_) for r_, a_, b_ in L_ if not any(q is not o and q['r'] == r_ and min(q['x1'], o['x1']) - max(q['x0'], o['x0']) > .3 * (o['x1'] - o['x0']) for q in ou)]
    ou = complete(ou, Gy, Gx, PW, v8, w, h, w8, h8, ppm, lim * h / h8, H, b, y_rd is not None, f)
    d['rangs'] = [(g['A'] / ppm, g['B'] / ppm) for g in Gy]; d['cols'] = [(g['A'] / ppm, g['B'] / ppm) for g in Gx]
    d['ou'] = ou; d['conf'] = float(np.mean([o['s'] for o in ou if o['vu']])) if any(o['vu'] for o in ou) else 0.
    d['li'] = balcons(f, d, n, vis, p, filants(f, p, v8, P8, d, n, vis, ppm), ppm); habille(f, b, d, n, vis, p, P8, ppm)
    return d

def complete(ou, Gy, Gx, PW, v8, w, h, w8, h8, ppm, lim, H, b, sol, f):
    """bouche les trous de la grille : fenêtres cachées ou manquées ; étages entiers cachés"""
    a = {(o['r'], o['c']): o for o in ou}
    def etat(x0, x1, y0, y1):
        x0, x1, y0, y1 = int(max(0, x0 * w8 / w)), int(x1 * w8 / w) + 1, int(max(0, y0 * h8 / h)), int(y1 * h8 / h) + 1; v = v8[y0:y1, x0:x1]
        if v.size == 0: return 0, 0
        return v.mean(), float((PW[y0:y1, x0:x1] * v).sum() / max(1, v.sum()))
    nr, nc = len(Gy), len(Gx)
    # colonnes fiables : vues sur au moins la moitié des rangs où elles sont visibles
    fiab = np.zeros(nc); vus = np.zeros((nr, nc))
    for c in range(nc):
        v = p_ = 0
        for r in range(nr):
            e = etat(Gx[c]['A'], Gx[c]['B'], Gy[r]['A'], Gy[r]['B']); vus[r, c] = e[0]
            if e[0] > .6: v += 1; p_ += (r, c) in a
        fiab[c] = p_ / v if v else 0
    chevauche = lambda x0, x1, y0, y1: any(min(x1, o['x1']) - max(x0, o['x0']) > .12 * ppm and min(y1, o['y1']) - max(y0, o['y0']) > .12 * ppm for o in ou)
    larg = {}
    for r in range(nr):
        L_ = [o['x1'] - o['x0'] for o in ou if o['r'] == r]; larg[r] = mdn(L_) if L_ else None
    for r in range(nr):
        nb = sum((r, c) in a for c in range(nc)); 
        for c in range(nc):
            if (r, c) in a: continue
            g, k = Gy[r], Gx[c]; v, s = etat(k['A'], k['B'], g['A'], g['B']); n_vu = sum((q, c) in a for q in range(nr))
            if n_vu < 2 and nr > 2 and not (nb >= 3 and v < .5): continue
            ok = (v < .6 and fiab[c] >= .5) or (v >= .6 and s > .16 and fiab[c] > .35 and nb >= 2) 
            if not ok: continue
            if chevauche(k['A'], k['B'], g['A'], g['B']): continue
            ou.append(dict(x0=k['A'], x1=k['B'], y0=g['A'], y1=g['B'], r=r, c=c, vu=0, s=s)); a[r, c] = ou[-1]
    gr = [i for i in range(nr) if sum((i, c) in a for c in range(nc)) >= max(1, .3 * nc)]
    # travées entières cachées par un voisin : même pas que les travées vues, symétrie des marges à défaut
    if gr and nc:
        ks = sorted((c for c in range(nc) if fiab[c] >= .5 or nc <= 2), key=lambda c: Gx[c]['A']); xc = [(Gx[c]['A'] + Gx[c]['B']) / 2 for c in ks]; e = np.diff(xc); e = e[(e > 1.7 * ppm) & (e < 5. * ppm)]
        if ks:
            l = float(mdn([Gx[c]['B'] - Gx[c]['A'] for c in ks])); mg = min(xc[0], w - xc[-1]); pas = float(mdn(e)) if len(e) else float(np.clip(2 * mg, 2.2 * ppm, 3.4 * ppm)); neuves = []
            for x0, x1, sens in [(0, xc[0], 0), (xc[-1], w, 2)] + [(p, q, 1) for p, q in zip(xc[:-1], xc[1:])]:
                if sens == 1: m = int(round((x1 - x0) / pas)); c_ = [x0 + (x1 - x0) * k / m for k in range(1, m)] if m > 1 else []
                else: m = int((x1 - x0 - max(.55 * l + .3 * ppm, min(mg, .5 * pas) * .85)) // pas); c_ = [xc[0] - k * pas if sens == 0 else xc[-1] + k * pas for k in range(1, m + 1)]
                neuves += c_
            for x in neuves:
                A, B = x - l / 2, x + l / 2; v = [etat(A, B, Gy[r]['A'], Gy[r]['B'])[0] for r in gr]
                if np.mean(v) > .45 or any(min(B, Gx[c]['B']) - max(A, Gx[c]['A']) > -.35 * ppm for c in ks): continue
                Gx.append(dict(A=A, B=B, a=A * w8 / w, b=B * w8 / w, i=[])); c = len(Gx) - 1; fiab = np.append(fiab, 1.)
                for r, q in zip(gr, v):
                    if q < .6 and not chevauche(A, B, Gy[r]['A'], Gy[r]['B']): ou.append(dict(x0=A, x1=B, y0=Gy[r]['A'], y1=Gy[r]['B'], r=r, c=c, vu=0, s=0)); a[r, c] = ou[-1]
            nc = len(Gx)
    # étages entiers cachés sous le dernier rang vu
    if gr and sol:
        cen = [(Gy[i]['A'] + Gy[i]['B']) / 2 for i in gr]; e = np.diff(cen); e = e[(e > 2.3 * ppm) & (e < 5.2 * ppm)]
        pas = float(mdn(e)) if len(e) else dict(haussmann=3.5, classique=3.6, canut=3.7, renaissance=3.2, art_deco=3.1, moderne=2.85, contemporain=2.85)[b['style']] * ppm
        i = gr[-1]; hf = Gy[i]['B'] - Gy[i]['A']; reste = lim - Gy[i]['B'] - .35 * ppm; k = int((reste + .3 * pas) // pas)
        if b.get('niv'):                                       # le nombre d'étages officiel tranche quand la hauteur le permet
            for q in (b['niv'] - 1 - len(gr), b['niv'] - len(gr)):
                if q > 0 and abs(q - k) == 1 and .80 * pas < reste / q < 1.28 * pas and abs(reste / q / pas - 1) < abs(reste / max(k, .5) / pas - 1) + .12: k = q; break
        bons = [c for c in range(nc) if fiab[c] >= .5 or nc <= 2]
        if k > 0 and k < 9:
            pr = min(pas * 1.06, reste / k) if reste / k > .8 * pas else pas
            for t in range(1, k + 1):
                y0, y1 = Gy[i]['A'] + t * pr, Gy[i]['B'] + t * pr
                v, _ = etat(0, w, y0, y1)
                if v > .55 or y1 > lim: continue                          # visible et vide : vraiment pas de fenêtre
                Gy.append(dict(A=y0, B=y1, a=y0, b=y1, i=[])); r = len(Gy) - 1
                for c in bons:
                    if etat(Gx[c]['A'], Gx[c]['B'], y0, y1)[0] < .6 and not chevauche(Gx[c]['A'], Gx[c]['B'], y0, y1): ou.append(dict(x0=Gx[c]['A'], x1=Gx[c]['B'], y0=y0, y1=y1, r=r, c=c, vu=0, s=0))
    return ou

def filants(f, p, v8, P8, d, n, vis, ppm):
    """bandeaux, corniche, balcons filants : crêtes horizontales de la classe « bandeau »"""
    h8, w8 = v8.shape; q = p[10] + .5 * p[9]; out = []
    V = v8.sum(1); prof = np.where(V > .25 * w8, (q * v8).sum(1) / np.maximum(V, 1), 0); prof = np.convolve(prof, [.25, .5, .25], 'same')
    lum = cv2.resize(n.max(2), (w8, h8), interpolation=cv2.INTER_AREA).astype(np.float32); fen = (p[3] + p[8] + p[12] + p[4]) > .4
    ref = mdn(lum[v8 & ~fen]) if (v8 & ~fen).any() else 180.
    i = 0; lim = (f['v1'] - d['rd']) * P8 if d['rd'] is not None else h8
    while i < h8:
        if prof[i] > .3:
            j = i
            while j < h8 and prof[j] > .3: j += 1
            m = i + int(prof[i:j].argmax()); y = f['v1'] - (i + j) / 2 / P8; e = max(.12, (j - i) / P8)
            col = ((q[i:j] * v8[i:j]).sum(0) / np.maximum(v8[i:j].sum(0), 1) > .3) | (v8[i:j].sum(0) == 0); col = cv2.morphologyEx(col.astype(np.uint8)[None], cv2.MORPH_CLOSE, np.ones((1, 17), np.uint8))[0]
            s = np.nonzero(np.diff(np.r_[0, col, 0]))[0].reshape(-1, 2); s = [t for t in s if t[1] - t[0] > 1.2 * P8]
            if s and i < lim + .6 * P8:
                u0, u1 = min(t[0] for t in s) / P8, max(t[1] for t in s) / P8; u0 = 0. if u0 < .5 else u0; u1 = f['L'] if u1 > f['L'] - .5 else u1
                if u1 - u0 >= max(1.5, .28 * f['L']):
                    z = lum[i:j][v8[i:j]]; cl = float(np.mean(z) / ref) if len(z) else 1.; tex = float(np.std(z) / ref) if len(z) else 0
                    haut = f['v1'] - y < 1.3 and u1 - u0 > .7 * f['L']
                    t = 'corniche' if haut and i < 1.0 * P8 else 'balcon' if e > .5 and cl < .8 else 'bandeau'
                    out.append([t, y, u0, u1, dict(corniche=.45, balcon=.8, bandeau=.12)[t], min(e, dict(corniche=.8, balcon=.25, bandeau=.4)[t]), round(cl, 2), round(e, 2), round(tex, 2)])
            i = j
        i += 1
    return out

def rangs_reguliers(ou, cle, a, b, part=.4):
    """groupes (rang ou travée) assez fournis et disjoints -> [(début, fin)] triés"""
    g = {}
    for o in ou: g.setdefault(o[cle], []).append(o)
    n = max((len(v) for v in g.values()), default=0); L = []
    for v in sorted(g.values(), key=lambda v: -len(v)):
        if len(v) < max(1, part * n): continue
        s = (float(mdn([o[a] for o in v])), float(mdn([o[b] for o in v])))
        if s[1] - s[0] > 3 and all(min(s[1], t[1]) - max(s[0], t[0]) < .15 * min(s[1] - s[0], t[1] - t[0]) for t in L): L.append(s)
    return sorted(L)
def bornes(L, a, z):
    b = [a] + [q[1] + .5 * (r[0] - q[1]) for q, r in zip(L[:-1], L[1:])] + [z]; return list(zip(b[:-1], b[1:]))

def comble(n, vis, ou, ref, lim, ppm):
    """bas (px) de la partie en toiture brisée : rangs du haut dont l'entre-fenêtres est sombre (ardoise, zinc)"""
    Ly, Lx = rangs_reguliers(ou, 'r', 'y0', 'y1'), rangs_reguliers(ou, 'c', 'x0', 'x1', .3); y = 0; e = max(1, int(.12 * ppm))
    xs = [int((a[1] + b[0]) / 2) for a, b in zip(Lx[:-1], Lx[1:]) if b[0] - a[1] > .5 * ppm] or ([int(Lx[0][0] / 2)] if Lx and Lx[0][0] > .8 * ppm else [])
    for k, (A, Z) in enumerate(Ly[:-1]):
        z = [mdn(n[int(A):max(int(A) + 1, int(Z)), max(0, i - e):i + e + 1].max(2)) for i in xs if vis[int(A):max(int(A) + 1, int(Z)), i].mean() > .8]
        if not z or mdn(z) > .62 * ref or k > 1: break
        y = Z + .45 * (Ly[k + 1][0] - Z)
    return int(y)

def balcons(f, d, n, vis, p, li, ppm):
    """balcons (filants, d'une ou plusieurs travées) : garde-corps sombre qui déborde de la fenêtre, juste sous son seuil sur la photo oblique"""
    h, w = vis.shape; lum = cv2.GaussianBlur(n, (0, 0), .06 * ppm).max(2).astype(np.float32); fen = cv2.resize((p[3] + p[8] + p[12] + p[4] + p[7]).astype(np.float32), (w, h)) > .4; mur = vis & ~fen
    ref = float(mdn(lum[mur])) if mur.any() else 180.; lim = (f['v1'] - d['rd']) * ppm if d['rd'] is not None else h; out = []; yc = d['comble'] = comble(n, vis, d['ou'], ref, lim, ppm)
    for r in sorted({o['r'] for o in d['ou'] if o['vu']}):
        W_ = [o for o in d['ou'] if o['r'] == r and o['vu']]; y1 = float(mdn([o['y1'] for o in W_]))
        if y1 < yc: continue                                   # au pied des lucarnes, le sombre est l'ardoise et le chéneau
        a, z = int(max(0, y1 - .05 * ppm)), int(min(lim, h, y1 + .95 * ppm))
        if z - a < .5 * ppm or mdn([o['y1'] - o['y0'] for o in W_]) < 1.2 * ppm: continue
        v = vis[a:z]; k = v.sum(0); s = np.where(k > .6 * (z - a), (lum[a:z] * v).sum(0) / np.maximum(k, 1) / ref, np.nan); s = cv2.blur(np.nan_to_num(s, nan=1.).astype(np.float32)[None], (int(.15 * ppm) | 1, 1))[0]
        haut = lum[a:z] / ref < .72; dense = (haut & v).sum(0) / np.maximum(k, 1)      # il faut de la hauteur sombre, pas l'ombre fine d'un appui
        on = ((s < .8) & (dense > .42)).astype(np.uint8)[None]; on = cv2.morphologyEx(on, cv2.MORPH_CLOSE, np.ones((1, int(.5 * ppm) | 1), np.uint8))[0]
        if on.mean() > .97 and w > 3 * ppm and s.min() > .6: continue                  # changement de matière sur toute la largeur
        for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
            dans = [o for o in W_ if min(j, o['x1']) - max(i, o['x0']) > .7 * (o['x1'] - o['x0'])]
            if not dans or j - i < 1.45 * ppm: continue
            if j - i < max(o['x1'] for o in dans) - min(o['x0'] for o in dans) + .45 * ppm: continue
            u0, u1 = i / ppm, j / ppm; u0 = 0. if u0 < .45 else u0; u1 = f['L'] if u1 > f['L'] - .45 else u1
            out.append(['balcon', f['v1'] - y1 / ppm - .05, u0, u1, .8, .25, round(float(s[i:j].mean()), 2), 0., 0.])
    q = []
    for l in li:                                              # bandes du réseau : gardées si elles ne décrivent pas un balcon déjà lu
        if any(b[1] - 1.5 < l[1] < b[1] + .45 and min(l[3], b[3]) - max(l[2], b[2]) > .4 * (l[3] - l[2]) for b in out): continue
        if yc and abs((f['v1'] - l[1]) * ppm - yc) < 1.6 * ppm and l[3] - l[2] > .6 * f['L']: l = ['corniche', l[1], 0., f['L'], .45, min(max(l[7], .35), .7)] + l[6:]      # corniche au pied du comble brisé
        if l[0] == 'balcon' and (l[7] < .75 or l[6] > .72): l = ['bandeau', l[1], l[2], l[3], .12, min(l[7], .4)] + l[6:]
        q.append(l)
    return q + out

def habille(f, b, d, n, vis, p, P8, ppm):
    """volets, garde-corps, encadrements, cintres"""
    h8, w8 = p.shape[1:]; h, w = vis.shape; hsv = None; vieux = b['style'] in ('haussmann', 'classique', 'canut', 'renaissance', 'art_deco')
    lum = n.max(2).astype(np.float32); fen = cv2.resize((p[3] + p[8] + p[12] + p[4] + p[7]).astype(np.float32), (w, h)) > .4; mur = vis & ~fen; ref = mdn(lum[mur]) if mur.any() else 180.
    for o in d['ou']:
        x0, x1, y0, y1 = [int(round(v)) for v in (o['x0'], o['x1'], o['y0'], o['y1'])]; e = .12 * ppm; o['vf'] = 0.; o['cv'] = None; o['e'] = 0; o['b'] = 0; o['a'] = 0.
        lw, lh = (x1 - x0) / ppm, (y1 - y0) / ppm
        if o['vu']:
            i = slice(max(0, int(y0 + e)), max(int(y0 + e) + 2, int(y1 - e))); j = slice(max(0, int(x0 + e)), max(int(x0 + e) + 2, int(x1 - e))); z = n[i, j].astype(np.float32); l = z.max(2)
            if l.size > 12:
                # lame par lame : rangée claire et unie = volet baissé
                me, sd = np.median(l, 1), l.std(1); ferme = (me > .52 * ref) & (sd < .15 * ref + 3); ferme = cv2.medianBlur(ferme.astype(np.uint8)[:, None], 5)[:, 0] > 0
                k = np.nonzero(~ferme)[0]; o['vf'] = 1. if len(k) < .12 * len(ferme) else float(k[0] / len(ferme)) if len(k) else 1.
                if ferme.any(): o['cv'] = [int(v) for v in mdn0(z[ferme].reshape(-1, 3))[::-1]]
                o['vit'] = float(mdn(l[~ferme]) / ref) if (~ferme).any() else None
            X0, X1, Y0, Y1 = [int(v * P8 / ppm) for v in (x0, x1, y0, y1)]; L8 = lambda c, a, z_, u, v: float(c[max(0, a):max(0, a) + max(1, z_ - a), max(0, u):max(1, v)].mean()) if 0 <= a < h8 and u < w8 and v > 0 else 0.
            g = p[7]; o['pb'] = L8(g, Y1 - 6, Y1 + 5, X0, X1); o['pl'] = max(L8(g, Y1 - 5, Y1 + 4, X0 - 5, X0 - 1), 0) + max(L8(g, Y1 - 5, Y1 + 4, X1 + 1, X1 + 5), 0)
            o['pf'] = max((L8(p[5], a, a + 3, X0, X1) for a in range(max(0, Y0 - 7), Y0 + 1)), default=0.); o['hf'] = float((p[5][max(0, Y0 - 9):Y0 + 1, max(0, X0):max(1, X1)].mean(1) > .35).sum() / P8) if Y0 > 0 else 0.
            c = p[3][Y0:Y1, max(0, X0):X1] + p[8][Y0:Y1, max(0, X0):X1]
            if c.shape[0] >= 8 and c.shape[1] >= 5:
                t = (c > .5).sum(1); bas = mdn(t[len(t) // 3:]) + 1e-3; o['a'] = float(np.clip((1 - t[0:2].mean() / bas) * 1.3 - .35, 0, 1))
    # homogénéité par rang : l'architecture se répète, seuls les volets varient
    for r in {o['r'] for o in d['ou']}:
        L_ = [o for o in d['ou'] if o['r'] == r]; V = [o for o in L_ if o['vu']]
        med = lambda k, z=0.: float(mdn([o.get(k) or 0. for o in V])) if V else z
        bal = [l for l in d['li'] if l[0] == 'balcon']; pb, pl, pf, hf, a = med('pb'), med('pl'), med('pf'), med('hf'), med('a')
        for o in L_:
            lh, lw = (o['y1'] - o['y0']) / ppm, (o['x1'] - o['x0']) / ppm; yb = f['v1'] - o['y1'] / ppm; uc = (o['x0'] + o['x1']) / 2 / ppm
            sur = any(l[2] - .1 < uc < l[3] + .1 and (abs(l[1] - yb) < .6 if l[7] == 0 else -1.6 < l[1] - yb < 1.3) for l in bal)
            q = o.get('pb', pb) if o['vu'] else pb
            o['b'] = 0 if sur else 'balconnet' if q > .33 and (o.get('pl', pl) if o['vu'] else pl) > .5 else 'garde' if q > .2 or pb > .2 or (vieux and lh > 1.45) else 0
            o['e'] = 'fronton' if pf > .45 and hf > .4 else 'linteau' if pf > .4 else 'cintre' if a > .35 else 'chambranle' if vieux else 0
            o['a'] = round(a if a > .3 else 0., 2); o['t'] = 'pf' if (sur or o['b'] == 'balconnet') and lh > 1.9 else 'l' if max(lh, lw) < 1.0 and min(lh, lw) < .85 else 'f'
