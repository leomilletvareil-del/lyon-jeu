"""Étalonnage de l'image, hors ligne, contre de vraies photos. Entrées : images HDR décomposées du vrai jeu (tools/rendu/decompose.js) dans shots/lumiere/brut/ : <vue>-a (tout), -b (sans soleil), -c (sans soleil ni rebond).
   python3 tools/rendu/etalonne.py sortie.jpg vue[,vue…] [--vrai] [--p soleil=1/1/1,ciel=…,rebond=…,expo=…,contraste=…,sat=…,local=…,monte=…,cle=…,gamma=…] [--p …]
Une ligne par vue ; colonnes : la vraie rue (--vrai), puis l'image d'aujourd'hui, puis un essai par --p. Affiche les niveaux L* (2, 10, 25, 50, 75, 90, 98 %) et la couleur moyenne (a*, b*, C*)."""
import sys, os, json, numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(D, '..', '..'); sys.path.insert(0, D); import developpe as V
B = RAC + '/shots/lumiere/' + os.environ.get('BRUT', 'brut') + '/'; L = V.L
def lit(n):
    m = json.load(open(B + n + '.json')); return np.maximum(np.fromfile(B + n + '.f16', np.float16).reshape(m['h'], m['w'], 4)[::-1, :, :3].astype(np.float32), 0), m
def parts(v):
    a, m = lit(v + ('-a' if os.path.exists(B + v + '-a.f16') else ''))
    if not os.path.exists(B + v + '-b.f16'): return dict(tout=a), m
    b, _ = lit(v + '-b'); c, _ = lit(v + '-c'); return dict(tout=a, soleil=np.maximum(a - b, 0), rebond=np.maximum(b - c, 0), ciel=c), m
def oeil(c):  # exposition automatique : même mesure que image.js
    h, w = c.shape[:2]; q = cv2.resize(np.minimum(c, 60), (w // 32, h // 32), interpolation=cv2.INTER_AREA); l = w_ = 0.
    for j in range(10):
        for i in range(14):
            u = ((i + .5) / 14, (j + .5) / 10); y = float(q[min(int((1 - u[1]) * q.shape[0]), q.shape[0] - 1), min(int(u[0] * q.shape[1]), q.shape[1] - 1)] @ L); d = ((u[0] - .5) * 1.5, (u[1] - .42) * 1.7); k = np.exp(-(d[0] ** 2 + d[1] ** 2) * 1.6); l += np.log2(np.clip(y, .004, 3)) * k; w_ += k
    return 2 ** (l / w_)
def niveaux(im):  # im : sRGB 0..1
    l = cv2.cvtColor(np.clip(im, 0, 1).astype(np.float32), cv2.COLOR_RGB2LAB); return np.percentile(l[..., 0], [2, 10, 25, 50, 75, 90, 98]).round().astype(int).tolist(), round(float(l[..., 1].mean()), 1), round(float(l[..., 2].mean()), 1), round(float(np.hypot(l[..., 1], l[..., 2]).mean()), 1)
def image(P, m, p):
    g = dict(m['image']); g.update({k: v for k, v in p.items() if k in g or k in ('pied', 'pivotc')}); v3 = lambda k: np.array(p.get(k, [1, 1, 1]), np.float32) * np.ones(3, np.float32)
    c = P['tout'] if 'soleil' not in P or not any(k in p for k in ('soleil', 'rebond', 'ciel')) else P['soleil'] * v3('soleil') + P['rebond'] * v3('rebond') + P['ciel'] * v3('ciel')
    if 'desat' in p: # ciel diffus moins bleu
        pass
    h, w = c.shape[:2]; flou = sum(cv2.GaussianBlur(np.minimum(c, 40), (0, 0), s * h / 540) for s in (2, 6, 18)) / 3; c = c * (1 - g['halo']) + flou * g['halo']
    return V.developpe(c, g, oeil(c), auto=p.get('auto', .62), bornes=(p.get('bas', .70), g.get('monte', 1.6)), loc=g.get('local', 0), pivot=p.get('pivot', .30))
if __name__ == '__main__':
    a = sys.argv[1:]; sortie, vues = a[0], a[1].split(','); E = [{}]; vrai = '--vrai' in a
    for i, q in enumerate(a):
        if q == '--p': E.append({k: ([float(x) for x in v.split('/')] if '/' in v else float(v)) for k, v in (z.split('=') for z in a[i + 1].split(','))})
    R = []
    for v in vues:
        P, m = parts(v); h, w = P['tout'].shape[:2]; lig = []
        if vrai:
            f = RAC + f'/shots/compare/vrai_{v}.jpg'; im = cv2.imread(f); im = np.zeros((h, w, 3), np.uint8) if im is None else cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA); lig.append(im); print(f'{v:32s} vrai ', *niveaux(im[..., ::-1] / 255.)) if im.any() else None
        for k, p in enumerate(E): o = image(P, m, p); print(f'{v:32s} {k}    ', *niveaux(o)); lig.append(np.clip(o[..., ::-1] * 255, 0, 255).astype(np.uint8))
        cv2.putText(lig[0], v, (6, 16), 0, .45, (0, 0, 0), 3); cv2.putText(lig[0], v, (6, 16), 0, .45, (255, 255, 255), 1); R.append(np.hstack(lig))
    im = np.vstack(R); k = min(1, 2000 / im.shape[1]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else im; cv2.imwrite(sortie, im, [1, 88]); print(sortie, im.shape)
