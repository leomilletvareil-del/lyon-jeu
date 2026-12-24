"""De plusieurs panoramas recalés à la devanture mesurée et photographiée : une façade à la fois.
  vues(f, D, P)            panoramas recalés qui voient la façade, du plus récent au plus ancien
  bande(f, v, …)           le rez-de-chaussée vu de face, une image par panorama, passants et véhicules masqués
  fond(…)                  image propre : médiane des prises d'accord, puis la prise la plus nette
  lecture(…)               vitrines, portes, montants, enseignes lues ; mesures par local
Résultat par façade : { date, vues, unites: [{ u0, u1, t, te, textes, dv }], textes, propre (JPEG) } ; bandeaux en pleine définition (JPEG) à part."""
import time, collections, warnings
from poses import *
import lecteur
PB = 40                                                           # px par mètre des bandes de travail (image SD : 25 à 60 px par mètre à cette distance)
@functools.lru_cache(maxsize=40)
def sd_et_masque(i):
    """image SD et masque (0/255) des passants, véhicules et sacs, un peu élargi ; gardé en mémoire pour les façades voisines"""
    im = pano.image_sd(i)
    if im is None: return None
    m = np.zeros(im.shape[:2], np.uint8); w = np.concatenate([im, im[:, :520]], 1)
    for x in range(0, 2048, 410):
        for c, s, a, b, d, e in lecteur._yolo(w[330:850, x:x + 520], .25):
            if c not in lecteur.GENES or (d - a) > 480: continue
            q = .06 * (d - a) + 3; r = .04 * (e - b) + 3
            for dx in (0, -2048): cv2.rectangle(m, (int(a + x - q + dx), int(b + 330 - r)), (int(d + x + q + dx), int(e + 330 + r)), 255, -1)
    return im, m
def vues(f, D, P, maxi=7):
    """[{i, id, pose, w, uc, cs, res, t, dens}] triées de la meilleure à la moins bonne"""
    c = (f['o'][0] + f['d'][0] * f['L'] / 2, f['o'][1] + f['d'][1] * f['L'] / 2); out = []
    for i in P['arbre'].query_ball_point(c, 34 + f['L'] / 2):
        d = D.get(P['id'][i].decode())
        if not d or 'pose' not in d or not fiable(d): continue
        p = d['pose']; dx, dz = p[0] - f['o'][0], p[2] - f['o'][1]; w = dx * f['n'][0] + dz * f['n'][1]; uc = dx * f['d'][0] + dz * f['d'][1]; q = min(max(uc, 0), f['L'])
        if not 2.2 < w < 26 or abs(uc - q) > .7 * w: continue
        lg = min(f['L'], uc + 1.5 * w) - max(0, uc - 1.5 * w); r = (16 if d['dens'] < 20 else 22.75) * 57.3 / math.hypot(w, uc - q); out.append(dict(i=i, id=P['id'][i].decode(), pose=p, w=w, uc=uc, couvre=lg / f['L'], res=r, t=d['t'], dens=d['dens'], err=min(d['acc'] or .1, d['fen'] or .1), seq=d['seq']))
    if not out: return []
    t1 = max(v['t'] for v in out)
    for v in out: v['note'] = min(v['res'], 120) / 120 * .8 + .7 * v['couvre'] + 1.2 * math.exp(-(t1 - v['t']) / 31556952 / .8) - 3 * v['err']
    out.sort(key=lambda v: -v['note']); mis = []
    for v in out:
        if len(mis) < maxi and all(math.hypot(v['pose'][0] - m['pose'][0], v['pose'][2] - m['pose'][2]) > 1. for m in mis): mis.append(v)
    return mis
def fiable(d): return d.get('acc') is not None and d['acc'] < .12 and d['na'] >= 40 or d['dens'] > 20 and d.get('fen') is not None and d['fen'] < .09 and d['nf'] >= 8      # un panorama isolé peut se tromper d'une fenêtre, sauf ceux de la Métropole, bien placés
def bandes(f, V, F, emps, y0, y1, ppm=PB, w=0.):
    """une bande par vue : images (n, h, l, 3), validité (n, h, l)"""
    G, M = [], []; l, h = int(round((f['L'] + .8) * ppm)), int(round((y1 - y0) * ppm)); us = -.4 + (np.arange(l) + .5) / ppm
    for v in V:
        q = sd_et_masque(v['id'])
        if q is None: G.append(None); M.append(None); continue
        mx, my = pano.cartes(f, v['pose'], -.4, f['L'] + .4, y0, y1, ppm, w); g = cv2.remap(q[0], mx[:h, :l], my[:h, :l], cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP); m = cv2.remap(q[1], mx[:h, :l], my[:h, :l], cv2.INTER_NEAREST, borderMode=cv2.BORDER_WRAP); ok = (m < 128) & (np.abs(us - v['uc']) < 1.75 * v['w'])[None]
        ok &= ~devant(f, v, F, emps, us)[None]; ok &= ~troncs(f, v, us, y1 - (np.arange(h) + .5) / ppm); v['clair'] = float(np.median(g[:, ::4].max(2)[ok[:, ::4]])) if ok[:, ::4].sum() > 200 else 0.; G.append(g); M.append(ok)
    k = [j for j in range(len(V)) if G[j] is not None and M[j].mean() > .12]; return [V[j] for j in k], [G[j] for j in k], [M[j] for j in k]
@functools.lru_cache(maxsize=1)
def arbres():
    """arbres de la Métropole : x, z, rayon du tronc, hauteur du fût, hauteur totale, rayon de la couronne"""
    p = EQ + 'arbres.npz'; A = np.load(p)['a'] if os.path.exists(p) else np.zeros((0, 6), np.float32); return A, cKDTree(A[:, :2]) if len(A) else None
def troncs(f, v, us, ys):
    """ce que cachent les arbres relevés entre l'appareil et le mur (couronne d'avril à octobre seulement)"""
    A, t = arbres(); out = np.zeros((len(ys), len(us)), bool)
    if t is None: return out
    p, w, uc = v['pose'], v['w'], v['uc']; s = max(f['s']); feuilles = 3 < time.gmtime(v['t']).tm_mon < 11
    for i in t.query_ball_point((p[0], p[2]), 26):
        x, z, r, hf, ht, rc = A[i]; dx, dz = x - f['o'][0], z - f['o'][1]; wt = dx * f['n'][0] + dz * f['n'][1]; ut = dx * f['d'][0] + dz * f['d'][1]
        if not .15 < wt < w - .6: continue
        k = w / (w - wt); u = uc + (ut - uc) * k; y = p[1] + (s + hf - p[1]) * k; out |= (np.abs(us - u) < (r + .22) * k)[None] & (ys < y + .3)[:, None]
        if feuilles: y0 = p[1] + (s + hf - .4 - p[1]) * k; out |= (np.abs(us - u) < rc * .9 * k)[None] & (ys > y0)[:, None]
    return out
def intrus_par_accord(V, G, M):
    """poteaux, feux, passants manqués : une prise contredite au même endroit par deux autres de la même époque qui, elles, sont d'accord -> masques corrigés"""
    out = list(M)
    for ep in epoques(V):
        if len(ep) < 3: continue
        med, _ = fond([G[j] for j in ep], [M[j] for j in ep], 0)
        for j, m in zip(ep, _intrus([G[j] for j in ep], [M[j] for j in ep], med)): out[j] = m
    return out
def epoques(V):
    """prises groupées par époque (moins de 14 mois d'écart), la plus récente d'abord : une boutique change souvent d'enseigne entre deux passages"""
    o = sorted(range(len(V)), key=lambda j: -V[j]['t']); G = []
    for j in o:
        if G and V[G[-1][0]]['t'] - V[j]['t'] < 3.7e7: G[-1].append(j)
        else: G.append([j])
    return G
def _intrus(G, M, med):
    E = [cv2.GaussianBlur(np.abs(g.astype(np.float32) - med).max(2), (0, 0), 3) for g in G]; ok = [(e < 20) & m for e, m in zip(E, M)]; nb = np.sum(ok, 0); out = []
    for e, m, o in zip(E, M, ok): x = ((e > 44) & m & (nb - o >= 2)).astype(np.uint8); x = cv2.morphologyEx(x, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); out.append(m & ~(cv2.dilate(x, np.ones((7, 7), np.uint8)) > 0))
    return out
def devant(f, v, F, emps, us):
    """colonnes cachées par un autre immeuble"""
    out = np.zeros(len(us), bool)
    for j in range(0, len(us), 20):
        u = us[j]; l = shapely.LineString([(v['pose'][0], v['pose'][2]), (f['o'][0] + f['d'][0] * u + f['n'][0] * .6, f['o'][1] + f['d'][1] * u + f['n'][1] * .6)]); out[j:j + 20] = any(emps[1][k].intersection(l).length > .8 for k in emps[0].query(l))
    return out
def _grad(g): z = cv2.GaussianBlur(cv2.cvtColor(g, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.2); return np.abs(cv2.Sobel(z, cv2.CV_32F, 1, 0)) + np.abs(cv2.Sobel(z, cv2.CV_32F, 0, 1))
def ajuste(G, M, ref, ppm=PB, cher=.45):
    """les bandes se superposent à 5-10 cm près ; on les cale sur la bande de référence par morceaux de 2,5 m (décalages lissés) -> bandes calées et décalages (n, morceaux, 2) en pixels"""
    h, l = M[0].shape; s = int(cher * ppm); pas = int(1.25 * ppm); la = int(2.5 * ppm); A = _grad(G[ref]) * M[ref]; X = list(range(0, max(1, l - la + 1), pas)) or [0]; out, dec = [], []
    for k in range(len(G)):
        if k == ref: out.append((G[k], M[k])); dec.append(np.zeros((len(X), 3))); continue
        B = _grad(G[k]) * M[k]; T = []
        for x in X:
            x1 = min(l, x + la); a = A[s:h - s, x + s:x1 - s]; b = B[:, x:x1]; bon = (M[k][:, x:x1] & M[ref][:, x:x1]).mean()
            if a.shape[1] < 12 or bon < .55 or a.std() < 1: T.append((0, 0, 0)); continue
            q = cv2.matchTemplate(b.astype(np.float32), a.astype(np.float32), cv2.TM_CCOEFF_NORMED); _, c, _, (i, j) = cv2.minMaxLoc(q); T.append((i - s, j - s, c if 0 < i < 2 * s and 0 < j < 2 * s else 0))
        T = np.array(T, float); p = np.maximum(T[:, 2] - .25, 0)
        if p.sum() < .08: out.append((G[k], M[k] & False)); dec.append(T); continue
        n = len(X); Z = np.zeros((n, 2))
        for i in range(n): e = p * np.exp(-((np.arange(n) - i) / 1.3) ** 2) + 1e-6 * p; Z[i] = (e[:, None] * T[:, :2]).sum(0) / e.sum()
        xc = np.array(X) + la / 2; mx = np.arange(l, dtype=np.float32); dx = np.interp(mx, xc, Z[:, 0]).astype(np.float32); dy = np.interp(mx, xc, Z[:, 1]).astype(np.float32); mapx = np.repeat((mx + dx)[None], h, 0); mapy = np.arange(h, dtype=np.float32)[:, None] + dy[None]
        out.append((cv2.remap(G[k], mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), cv2.remap(M[k].astype(np.uint8), mapx, mapy, cv2.INTER_NEAREST) > 0)); dec.append(np.c_[Z, p])
    return [o[0] for o in out], [o[1] for o in out], dec
def egalise(G, M, ref):
    """même exposition que la bande de référence (gain par canal sur les pixels vus par les deux)"""
    out, gain = [], []
    for k, g in enumerate(G):
        m = M[k] & M[ref]
        if k == ref or m.sum() < 400: out.append(g); gain.append(np.ones(3)); continue
        r = np.clip([(np.median(G[ref][..., c][m]) + 8) / (np.median(g[..., c][m]) + 8) for c in range(3)], .5, 2.); gain.append(r); out.append(np.clip(g * r[None, None], 0, 255).astype(np.uint8))
    return out, gain
def fond(G, M, ref):
    """image propre et nombre de prises d'accord par pixel : médiane des prises"""
    S = np.stack(G); V = np.stack(M); n = V.sum(0)
    if len(G) == 1: return G[0], n
    Z = np.where(V[..., None], S, 0).astype(np.float32); Z[~V] = np.nan
    with warnings.catch_warnings(): warnings.simplefilter('ignore'); med = np.nanmedian(Z, 0)
    return np.where(np.isfinite(med), med, 0).astype(np.uint8), n
def fond_recent(V, G, M):
    """médiane de l'époque la plus récente ; les plus anciennes ne servent que là où elle n'a rien vu"""
    med = n = None
    for ep in epoques(V):
        a, b = fond([G[j] for j in ep], [M[j] for j in ep], 0)
        if med is None: med, n = a.copy(), b.copy()
        else: k = n == 0; med[k] = a[k]; n = np.where(k, b, n)
    return med, n
def regards(f, V, G, M, med, n, ppm=PB):
    """quelle prise pour quelle colonne : la plus nette, de face, récente et dégagée, en changeant le moins possible, et de préférence là où les deux prises se ressemblent -> rang par colonne (-1 : rien vu)"""
    h, l = M[0].shape; a, b = int(.12 * h), int(.92 * h); us = -.4 + (np.arange(l) + .5) / ppm; t1 = max(v['t'] for v in V); C = []; fl = lambda x: cv2.blur(np.float32(x)[None], (2 * ppm // 3 | 1, 1))[0]
    for v, g, m in zip(V, G, M):
        val = m[a:b].mean(0); r = (16 if v['dens'] < 20 else 22.75) * 57.3 * v['w'] / ((us - v['uc']) ** 2 + v['w'] ** 2); d = np.where(m[a:b] & (n[a:b] > 2), np.abs(g[a:b].astype(np.float32) - med[a:b]).mean(2), 0).mean(0); C.append(3.2 * (1 - fl(val)) + 1.1 * (1 - np.minimum(r, 90) / 90) + 1.7 * (1 - math.exp(-(t1 - v['t']) / 31556952)) + np.minimum(fl(d) / 30, 1.) + 1.3 * (1 - min(1., v.get('clair', 90) / 60)) + 60. * (val < .3))
    C = np.array(C); k = len(V); T = np.zeros((k, l), np.int16); S = C[:, 0].copy(); dif = np.ones((k, k, l)) * 1.
    for i in range(k):
        for j in range(i): q = fl(np.abs(G[i][a:b].astype(np.float32) - G[j][a:b]).mean((0, 2))); dif[i, j] = dif[j, i] = np.where((M[i] & M[j])[a:b].mean(0) > .5, q / 9., 4.)
    e = fl(_grad(med)[a:int(.66 * h)].mean(0)); e = np.clip(e / (np.median(e) + 1e-3), .35, 4.)      # on ne change jamais de prise au milieu d'un mot : la couture va là où le mur est uni
    for x in range(1, l): Z = S[None] + 3. * e[x] + 6. * dif[:, :, x] * e[x]; Z[np.arange(k), np.arange(k)] = S; T[:, x] = Z.argmin(1); S = C[:, x] + Z.min(1)
    out = np.empty(l, np.int16); j = int(S.argmin())
    for x in range(l - 1, -1, -1): out[x] = j; j = T[j, x]
    return np.where(np.stack(M).any(0)[a:b].mean(0) < .3, -1, out)
def assemble(f, V, G, M, dec, gain, qui, y0, y1, ppm=64, hd=True):
    """la bande nette : chaque morceau vient d'une seule prise, en pleine définition ; les trous (passants) sont bouchés par les autres prises -> (image, vu)"""
    l, h = int(round((f['L'] + .8) * ppm)), int(round((y1 - y0) * ppm)); out = np.zeros((h, l, 3), np.uint8); vu = np.zeros((h, l), bool); k = ppm / PB; bords = [0] + (np.nonzero(np.diff(qui))[0] + 1).tolist() + [len(qui)]; poses_ = np.zeros((h, l), np.float32); n = 0
    for a, b in zip(bords[:-1], bords[1:]):
        j = int(qui[a])
        if j < 0: continue
        a0, b0 = max(0, a - 6), min(len(qui), b + 6); u0, u1 = -.4 + a0 / PB, -.4 + b0 / PB; v = V[j]; X = np.arange(len(dec[j])) * (1.25 * PB) + 1.25 * PB; xs = (np.arange(int(round((u1 - u0) * ppm))) + .5) / k + a0; dx, dy = [np.interp(xs, X, dec[j][:, c]) / PB for c in (0, 1)]
        z = None; m0, m1 = dx.min() - .05, dx.max() + .05; e0, e1 = -dy.max() - .05, -dy.min() + .05
        if hd: z, q = pano.redresse_hd(v['id'], v['dens'], f, v['pose'], u0 + m0, u1 + m1, y0 + e0, y1 + e1, ppm); n += q
        if z is None: z = pano.redresse_sd(sd_et_masque(v['id'])[0], f, v['pose'], u0 + m0, u1 + m1, y0 + e0, y1 + e1, ppm)
        L_ = len(xs); mx = (np.arange(L_) + (dx - m0) * ppm).astype(np.float32); my = np.arange(h, dtype=np.float32)[:, None] + (((e1 + dy)) * ppm).astype(np.float32)[None]; z = cv2.remap(z, np.repeat(mx[None], h, 0), my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); z = np.clip(z * gain[j][None, None], 0, 255).astype(np.uint8); ma = cv2.resize(M[j][:, a0:b0].astype(np.uint8), (L_, h), interpolation=cv2.INTER_NEAREST) > 0; x0 = int(round(a0 * k)); L_ = min(L_, l - x0); al = np.minimum(np.minimum(np.arange(L_) + 1, np.arange(L_)[::-1] + 1) / (12. * k), 1.)[None]; z, ma = z[:, :L_], ma[:, :L_]
        p0 = poses_[:, x0:x0 + L_]; q = np.where(ma, al, al * .001); t = q / np.maximum(q + p0, 1e-6); out[:, x0:x0 + L_] = np.clip(out[:, x0:x0 + L_] * (1 - t[..., None]) + z * t[..., None], 0, 255); poses_[:, x0:x0 + L_] = np.maximum(p0, q); vu[:, x0:x0 + L_] |= ma
    trou = ~vu; bouche = np.zeros_like(trou)
    if trou.any():                                             # passants : la meilleure autre prise, au même endroit
        W = [(-m.mean(), j) for j, m in enumerate(M)]
        for _, j in sorted(W):
            m = cv2.resize(M[j].astype(np.uint8), (l, h), interpolation=cv2.INTER_NEAREST) > 0; q = trou & m & ~bouche
            if q.sum() < 30: continue
            al = cv2.GaussianBlur(q.astype(np.float32), (0, 0), 3)[..., None]; al = np.where(q[..., None], np.maximum(al, .5), 0 * al); out = np.clip(out * (1 - al) + cv2.resize(G[j], (l, h), interpolation=cv2.INTER_CUBIC) * al, 0, 255).astype(np.uint8); bouche |= q
    return out, vu | bouche, bouche, n
def gris(v, sol):
    """couleur du sol de la rue (enrobé, dalles) dans ce panorama : à peu près grise en vrai, elle donne la teinte de la lumière -> (b, v, r) ou None"""
    im, m = sd_et_masque(v['id']); a, d = [q.ravel() for q in np.meshgrid(np.arange(0, 360, 6.), (2.6, 3.4, 4.4, 5.6, 7.))]; p = v['pose']; u, l = pano.projette(np.c_[p[0] + d * np.sin(np.radians(a)), np.full(len(a), sol), p[2] - d * np.cos(np.radians(a))], p); u, l = u.astype(int) % im.shape[1], np.clip(l.astype(int), 0, im.shape[0] - 1); c = cv2.blur(im, (5, 5))[l, u].astype(np.float32); c = c[m[l, u] == 0]; k = (c.max(1) - c.min(1)) / (c.max(1) + 1) < .3; c = c[k & (c.mean(1) > 14) & (c.max(1) < 248)]; return np.median(c, 0).tolist() if len(c) > 40 else None
def robe(f, D, P, F, emps, hd=True, ppm=int(os.environ.get('LYON_PPM', '80'))):
    """rez-de-chaussée d'une façade -> { date, y0, y1, ppm, net (image), vu, bouche, vues, qui } ou None"""
    V = vues(f, D, P)
    if not V: return None
    s = max(f['s']); y0, y1 = min(f['s']) - .3, s + 6.4; V, G, M = bandes(f, V, F, emps, y0, y1)
    if not V: return None
    ref = max(range(len(V)), key=lambda k: V[k]['note'] * M[k].mean() * min(1., .35 + V[k]['clair'] / 90)); G, M, dec = ajuste(G, M, ref); k = [j for j in range(len(V)) if M[j].any()]; V, G, M, dec, ref = [V[j] for j in k], [G[j] for j in k], [M[j] for j in k], [dec[j] for j in k], k.index(ref); G, gain = egalise(G, M, ref); med, n = fond_recent(V, G, M); M = intrus_par_accord(V, G, M); qui = regards(f, V, G, M, med, n); net, vu, bou, nt = assemble(f, V, G, M, dec, gain, qui, y0, y1, ppm, hd)
    if (qui >= 0).mean() < .15: return None
    pris = sorted(set(int(q) for q in qui if q >= 0)); return dict(date=max(V[j]['t'] for j in pris), y0=y0, y1=y1, ppm=ppm, net=net, vu=vu, bouche=bou, med=med, n=n, qui=qui, vues=[dict(id=v['id'], t=v['t'], clair=v['clair'], uc=float(v['uc']), w=float(v['w']), pose=v['pose']) for v in V], tuiles=nt, quand=np.array([V[j]['t'] if j >= 0 else 0 for j in qui[::10]], np.int64), gris=gris(V[ref], min(f['s'])), ecart=[round(float(np.abs(d[:, :2]).mean() / PB), 3) for d in dec])
# ---------- un secteur
O_ = {}
def _robe(cle):
    from enseignes import lire
    f, D, P, F, emps, hd = O_['f'][cle], O_['D'], O_['P'], O_['F'], O_['emps'], O_['hd']
    dc = O_.get('decal', {}).get(cle)
    if dc: D = {i: dict(d, pose=d['pose'] - np.array([dc[0], 0, dc[1], 0, 0, 0])) for i, d in D.items()}
    try: r = robe(f, D, P, F, emps, hd)
    except Exception as e: return cle, dict(rate=f'{type(e).__name__} : {e}')
    if r is None: return cle, None
    lire(r, f); g = cv2.resize(r['seg'].argmax(0).astype(np.uint8), r['net'].shape[1::-1], interpolation=cv2.INTER_NEAREST); m = (g == 2) & r['vu'] & ~r['bouche'] & (r['y1'] - (np.arange(g.shape[0]) + .5) / r['ppm'] > max(f['s']) + 3.9)[:, None]; r['mur'] = (np.median(r['net'][m], 0).tolist(), int(m.sum())) if m.sum() > 2000 else None; return cle, emballe(r)
def emballe(r):
    """fiche légère : images en WebP et PNG"""
    q = {k: r[k] for k in ('date', 'y0', 'y1', 'ppm', 'textes', 'vues', 'tuiles', 'ecart', 'mur', 'gris', 'quand')}; q['net'] = cv2.imencode('.webp', r['net'], [cv2.IMWRITE_WEBP_QUALITY, 76])[1].tobytes(); q['med'] = cv2.imencode('.webp', cv2.resize(r['med'], None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 62])[1].tobytes(); q['n'] = cv2.imencode('.png', np.minimum(cv2.resize(r['n'].astype(np.uint8), None, fx=.15, fy=.15, interpolation=cv2.INTER_NEAREST), 9))[1].tobytes(); v = cv2.resize((r['vu'].astype(np.uint8) + r['bouche']) * 100, None, fx=.25, fy=.25, interpolation=cv2.INTER_NEAREST); q['vu'] = cv2.imencode('.png', v)[1].tobytes(); q['ouv'] = {k: np.float16(x) for k, x in r['ouv'].items()}; q['seg'] = cv2.imencode('.png', r['seg'].argmax(0).astype(np.uint8))[1].tobytes(); return q
def deballe(q):
    r = dict(q); r['net'] = cv2.imdecode(np.frombuffer(q['net'], np.uint8), 1); v = cv2.resize(cv2.imdecode(np.frombuffer(q['vu'], np.uint8), 0), r['net'].shape[1::-1], interpolation=cv2.INTER_NEAREST); r['vu'], r['bouche'] = v > 50, v > 150; r['ouv'] = {k: np.float32(x) for k, x in q['ouv'].items()}; r['seg'] = cv2.imdecode(np.frombuffer(q['seg'], np.uint8), 0); return r
def par_les_noms(I, J, R0, vises, D):
    """les enseignes lues d'une même séquence tombent-elles toutes à côté de leur place sur la carte, du même côté ? -> { façade : (dx, dz) à retirer aux appareils }"""
    from enseignes import accord, nu
    p = f'{EQ}noms.json'
    if not os.path.exists(p): return {}
    N, A = json.load(open(p)), json.load(open(f'{EQ}aff/s_{I}_{J}.json'))['facades']; L = []; suite = lambda q: collections.Counter(D[v['id']]['seq'] for v in q['vues'] if v['id'] in D).most_common(1)[0][0]
    for c, q in R0.items():
        f = vises.get(c); T = [t for t in q['textes'] if t[5] > .5 and t[3] - t[2] > .07]
        if f is None or not T: continue
        for o in A.get(c, []):
            n = N.get(o['id'])
            if not n or o['rang'] > 2 or len(nu(n)) < 4: continue
            v, k = accord(n, T)
            if v < .74: continue
            m = float(np.median([(T[i][0] + T[i][1]) / 2 for i in k])); e = m - o['u']; L.append((f['o'][0] + f['d'][0] * m, f['o'][1] + f['d'][1] * m, e * f['d'][0], e * f['d'][1], suite(q), c, n))
    out = {}
    if len(L) < 2: return out
    P_, V_ = np.array([l[:2] for l in L]), np.array([l[2:4] for l in L]); S_ = np.array([l[4] for l in L])
    for c, q in R0.items():
        f = vises.get(c)
        if f is None: continue
        m = np.array([f['o'][0] + f['d'][0] * f['L'] / 2, f['o'][1] + f['d'][1] * f['L'] / 2]); d = np.hypot(*(P_ - m).T); k = np.nonzero((S_ == suite(q)) & (d < 45))[0]; noms = {L[i][6] for i in k}
        if len(noms) < 2: continue
        k = k[np.argsort(d[k])[:7]]; md = np.median(V_[k], 0); ec = np.hypot(*(V_[k] - md).T); a = float(np.hypot(*md)); long = abs(float(md @ np.array(f['d'])))      # seulement le long du mur
        if 1.4 < long < 9 and np.median(ec) < (1.0 if len(noms) < 4 else 1.5) and (ec < 1.6).mean() > .59: g = float(md @ np.array(f['d'])); out[c] = (g * f['d'][0], g * f['d'][1])
    return out
def robes(I, J, rue=None, hd=True, cles=None):
    from ensemble import carte, COEURS
    t0 = time.time(); os.makedirs(EQ + 'robes', exist_ok=True); p = f'{EQ}robes/r_{I}_{J}.pkl'; R0 = pickle.load(open(p, 'rb')) if os.path.exists(p) else {}; D = pickle.load(open(f'{EQ}poses/a_{I}_{J}.pkl', 'rb')); vises, _, M = choisit(I, J, rue); F, REFS, A, emps = M; L = [c for c in vises if not cles or c in cles]; O_.update(f=vises, D=D, P=index(), F=F, emps=emps, hd=hd); lot = max(4, COEURS * 10); n = 0
    L.sort(key=lambda c: (vises[c]['o'][0] // 40, vises[c]['o'][1]))      # façades voisines à la suite : les mêmes panoramas servent
    for k in range(0, len(L), lot):
        for c, r in carte(_robe, L[k:k + lot], 1):
            if r is not None and 'rate' in r: print('  ', c, r['rate'], flush=True)
            elif r is not None: R0[c] = r; n += 1
        pickle.dump(R0, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p); print(min(k + lot, len(L)), '/', len(L), 'façades,', n, 'photographiées', round(time.time() - t0), 's', flush=True)
    if FERME and not cles:                                        # seconde passe : les rues calées sur la fenêtre d'à côté se trahissent par leurs enseignes
        for tour in range(2):
            de = par_les_noms(I, J, R0, vises, D)
            if tour: print('  après correction, encore décalées :', len(de), flush=True); break
            print('  enseignes : ', len(de), 'façades décalées de', round(float(np.median([math.hypot(*v) for v in de.values()])), 1) if de else 0, 'm, refaites', flush=True)
            if not de: break
            O_['decal'] = de
            for c, r in carte(_robe, list(de), 1):
                if r is not None and 'rate' not in r: r['decal'] = de[c]; R0[c] = r
        O_.pop('decal', None); pickle.dump(R0, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p)
    return R0
