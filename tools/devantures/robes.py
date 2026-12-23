"""De plusieurs panoramas recalés à la devanture mesurée et photographiée : une façade à la fois.
  vues(f, D, P)            panoramas recalés qui voient la façade, du plus récent au plus ancien
  bande(f, v, …)           le rez-de-chaussée vu de face, une image par panorama, passants et véhicules masqués
  fond(…)                  image propre : médiane des prises d'accord, puis la prise la plus nette
  lecture(…)               vitrines, portes, montants, enseignes lues ; mesures par local
Résultat par façade : { date, vues, unites: [{ u0, u1, t, te, textes, dv }], textes, propre (JPEG) } ; bandeaux en pleine définition (JPEG) à part."""
import time, collections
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
        lg = min(f['L'], uc + 1.5 * w) - max(0, uc - 1.5 * w); r = (16 if d['dens'] < 20 else 22.75) * 57.3 / math.hypot(w, uc - q); out.append(dict(i=i, id=P['id'][i].decode(), pose=p, w=w, uc=uc, couvre=lg / f['L'], res=r, t=d['t'], dens=d['dens'], err=d['err'] or .1, seq=d['seq']))
    if not out: return []
    t1 = max(v['t'] for v in out)
    for v in out: v['note'] = min(v['res'], 120) / 120 * .8 + .7 * v['couvre'] + 1.2 * math.exp(-(t1 - v['t']) / 31556952 / .8) - 3 * v['err']
    out.sort(key=lambda v: -v['note']); mis = []
    for v in out:
        if len(mis) < maxi and all(math.hypot(v['pose'][0] - m['pose'][0], v['pose'][2] - m['pose'][2]) > 1. for m in mis): mis.append(v)
    return mis
def fiable(d): return bonne(d) or d['note'] > .66 and (d['err'] is None or d['err'] < .16)
def bandes(f, V, F, emps, y0, y1, ppm=PB, w=0.):
    """une bande par vue : images (n, h, l, 3), validité (n, h, l)"""
    G, M = [], []; l, h = int(round((f['L'] + .8) * ppm)), int(round((y1 - y0) * ppm)); us = -.4 + (np.arange(l) + .5) / ppm
    for v in V:
        q = sd_et_masque(v['id'])
        if q is None: G.append(None); M.append(None); continue
        mx, my = pano.cartes(f, v['pose'], -.4, f['L'] + .4, y0, y1, ppm, w); g = cv2.remap(q[0], mx[:h, :l], my[:h, :l], cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP); m = cv2.remap(q[1], mx[:h, :l], my[:h, :l], cv2.INTER_NEAREST, borderMode=cv2.BORDER_WRAP); ok = (m < 128) & (np.abs(us - v['uc']) < 1.75 * v['w'])[None]
        ok &= ~devant(f, v, F, emps, us)[None]; G.append(g); M.append(ok)
    k = [j for j in range(len(V)) if G[j] is not None and M[j].mean() > .12]; return [V[j] for j in k], [G[j] for j in k], [M[j] for j in k]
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
    out = []
    for k, g in enumerate(G):
        m = M[k] & M[ref]
        if k == ref or m.sum() < 400: out.append(g); continue
        r = np.array([(np.median(G[ref][..., c][m]) + 8) / (np.median(g[..., c][m]) + 8) for c in range(3)]); out.append(np.clip(g * np.clip(r, .5, 2.)[None, None], 0, 255).astype(np.uint8))
    return out
def fond(G, M, ref):
    """image propre et nombre de prises d'accord par pixel : médiane, puis, là où une prise nette est d'accord avec elle, cette prise"""
    S = np.stack(G); V = np.stack(M); n = V.sum(0); Z = np.where(V[..., None], S, 0).astype(np.float32); Z[~V] = np.nan
    with np.errstate(all='ignore'): med = np.nanmedian(Z, 0)
    med = np.where(np.isfinite(med), med, 0); net = np.stack([cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.cvtColor(g, cv2.COLOR_BGR2GRAY).astype(np.float32), cv2.CV_32F)), (0, 0), 7) for g in G]); ec = np.stack([cv2.GaussianBlur(np.abs(g.astype(np.float32) - med).max(2), (0, 0), 4) for g in G]); q = net * np.exp(-(ec / 22) ** 2) * V; q[ref] *= 1.25; k = q.argmax(0); k = cv2.medianBlur(k.astype(np.uint8), 31) if len(G) > 1 else k.astype(np.uint8); out = np.zeros_like(G[0]); P = np.zeros(k.shape + (1,), np.float32); acc = np.zeros(k.shape + (3,), np.float32)
    for j in range(len(G)): p = cv2.GaussianBlur((k == j).astype(np.float32), (0, 0), 5)[..., None] * (V[j][..., None] + 1e-4) * (ec[j][..., None] < 45); acc += p * G[j]; P += p
    out = np.where(P > 1e-3, acc / np.maximum(P, 1e-3), med); return np.clip(out, 0, 255).astype(np.uint8), n, med.astype(np.uint8)
