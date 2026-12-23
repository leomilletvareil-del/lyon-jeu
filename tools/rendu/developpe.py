"""Règle la courbe de l'image hors ligne, sur des images HDR du vrai jeu (node tools/photo.mjs … --brut).
   python3 tools/rendu/developpe.py sortie.jpg vue.f16 [vue.f16 …] [--p expo=1.2,contraste=1.3 [--p …]]     une colonne par jeu de réglages (le premier = ceux de l'image)
Même calcul que src/rendu/developpe.js (AgX + contraste + teintes partagées) ; sans halo ni grain."""
import sys, json, numpy as np, cv2
def charge(f):
    m = json.load(open(f[:-4] + '.json')); a = np.fromfile(f, np.float16).reshape(m['h'], m['w'], 4)[::-1, :, :3].astype(np.float32); return a, m
E_ = np.array([[.856627153315983, .0951212405381588, .0482516061458583], [.137318972929847, .761241990602591, .101439036467562], [.11189821299995, .0767994186031903, .811302368396859]], np.float32)
R1 = np.array([[.6274, .3293, .0433], [.0691, .9195, .0113], [.0164, .0880, .8956]], np.float32); S1 = np.array([[1.1271005818144368, -.11060664309660323, -.016493938717834573], [-.1413297634984383, 1.157823702216272, -.016493938717834257], [-.14132976349843826, -.11060664309660294, 1.2519364065950405]], np.float32); R2 = np.array([[1.6605, -.5876, -.0728], [-.1246, 1.1329, -.0083], [-.0182, -.1006, 1.1187]], np.float32); L = np.array([.2126, .7152, .0722], np.float32)
def local(c, force, pivot=.30):
    """exposition locale : retient les grandes plages claires, ouvre les grandes plages sombres (flou large, comme le halo du jeu)"""
    if not force: return c
    h, w = c.shape[:2]; l = np.minimum(c, 6.) @ L; b = 0; p = 0
    for d, q in ((16, .30), (32, .35), (64, .35)): s = cv2.resize(l, (max(2, w // d), max(2, h // d)), interpolation=cv2.INTER_AREA); s = cv2.GaussianBlur(s, (0, 0), 1.); b = b + q * cv2.resize(s, (w, h), interpolation=cv2.INTER_CUBIC); p += q
    return c * (np.clip(np.maximum(b / p, 1e-3) / pivot, .08, 12) ** -force)[..., None]
def developpe(c, g, ex, cle=None, auto=.62, bornes=(.72, 1.9), loc=0., pivot=.30):
    k = np.clip((g['cle'] / max(ex, 1e-4)) ** auto, *bornes); c = np.maximum(c, 0) * k; c = local(c, loc, pivot); c = c * g['expo'] * np.array(g['bal'], np.float32) * 1.12
    c = c @ R1.T @ E_.T; c = np.clip((np.log2(np.maximum(c, 1e-10)) + 12.47393) / 16.5, 0, 1); x2 = c * c; x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232
    c = np.maximum(c, 0) * g['blanc']; l = np.maximum(c @ L, 1e-4)[..., None]; P = g.get('pivotc', .42); p = g['contraste']; pp = g.get('pied') or p; f = lambda v: np.where(v < P, P * (np.maximum(v, 0) / P) ** pp, 1 - (1 - P) * np.maximum((1 - v) / (1 - P), 0) ** p)  # pied : exposant des ombres, contraste : celui des clairs
    c = c * (f(l) / l) * .65 + f(c) * .35; l = (c @ L)[..., None]; c = np.maximum(l + (c - l) * g['sat'] * 1.06, 0); t = np.clip((l - .12) / .6, 0, 1); t = t * t * (3 - 2 * t); c = c * (np.array(g['ombres'], np.float32) * (1 - t) + np.array(g['hautes'], np.float32) * t)
    c = np.clip(c, 0, 1.2) @ S1.T; c = np.clip(np.maximum(c, 0) ** 2.2 @ R2.T, 0, 1); return np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
if __name__ == '__main__':
    a = sys.argv[1:]; P = [{}]; F = []; i = 1
    while i < len(a):
        if a[i] == '--p': P.append({k: [float(x) for x in v.split('/')] if '/' in v else float(v) for k, v in (q.split('=') for q in a[i + 1].split(','))}); i += 2
        else: F.append(a[i]); i += 1
    lignes = []
    for f in F:
        c, m = charge(f); ys = c @ L; print(f.split('/')[-1], 'clé mesurée', round(m['expo'], 3), 'percentiles', [round(float(v), 3) for v in np.percentile(ys, [1, 10, 25, 50, 75, 90, 99])]); lignes.append(np.hstack([developpe(c * p.get('gain', 1.), m['image'] | {k: v for k, v in p.items() if k not in ('auto', 'loc', 'pivot', 'haut', 'gain')}, m['expo'] * p.get('gain', 1.), auto=p.get('auto', .62), loc=p.get('loc', 0.), pivot=p.get('pivot', .3), bornes=(.72, p.get('haut', 1.9))) for p in P]))
    im = np.vstack(lignes); im = im if im.shape[1] <= 2000 else cv2.resize(im.astype(np.float32), None, fx=2000 / im.shape[1], fy=2000 / im.shape[1], interpolation=cv2.INTER_AREA); cv2.imwrite(a[0], np.clip(im[..., ::-1] * 255, 0, 255), [1, 90]); print(a[0], im.shape)
