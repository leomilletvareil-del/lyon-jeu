"""Atlas des décalques de rue (2048 x 2048, WebP avec transparence) : plaques, avaloirs, feuilles, fissures, taches, rustines, dalles podotactiles, pictogrammes peints.
-> public/assets/rues/decalques.webp et tools/sol/atlas.json {nom: [x, y, l, h]}"""
import json, cv2, numpy as np, glob, os
from PIL import Image, ImageDraw, ImageFont
A = '/home/claude/raw/eq_rues/acg/'; RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
N = 2048; at = np.zeros((N, N, 4), np.float32); R = {}; rng = np.random.default_rng(5)
def lit(nom, canal): f = glob.glob(f'{A}{nom}_*_{canal}.jpg'); return cv2.imread(f[0]).astype(np.float32) / 255 if f else None
cur = [0, 0, 0]
def pose(nom, im, l, h):
    """range l'image RGBA (0..1) dans l'atlas, bord de 6 px"""
    if cur[0] + l > N: cur[0] = 0; cur[1] += cur[2]; cur[2] = 0
    x, y = cur[0], cur[1]; assert y + h <= N, nom
    im = cv2.resize(im, (l - 12, h - 12), interpolation=cv2.INTER_AREA); im = cv2.copyMakeBorder(im, 6, 6, 6, 6, cv2.BORDER_REPLICATE)
    at[y:y + h, x:x + l] = im; R[nom] = [x + 6, y + 6, l - 12, h - 12]; cur[0] += l; cur[2] = max(cur[2], h)
def rgba(c, a): return np.dstack([c, a if a.ndim == 2 else a[:, :, 0]])
def rond(n, r=.985, flou=2): y, x = np.mgrid[0:n, 0:n]; d = np.hypot(x - n / 2 + .5, y - n / 2 + .5); return np.clip((r * n / 2 - d) / flou + .5, 0, 1).astype(np.float32)
def bruit(n, s, g=None): return cv2.normalize(cv2.GaussianBlur((g or rng).standard_normal((n, n)).astype(np.float32), (0, 0), s), None, 0, 1, cv2.NORM_MINMAX)
# plaques rondes : la texture est cadrée sur la plaque
def plaque(nom, src, cadre, ton=1.0):
    c = lit(src, 'Color'); n = c.shape[0]; x, y, w = [int(v * n) for v in cadre]; c = c[y:y + w, x:x + w]; c = cv2.medianBlur((np.clip(cv2.resize(c, (308, 308), interpolation=cv2.INTER_AREA), 0, 1) * 255).astype(np.uint8), 5).astype(np.float32) / 255; w = 308; g = c.mean(2, keepdims=True); c = (g * .75 + c * .25) * ton; pose(nom, rgba(c, rond(w, .97, 3)), 320, 320)
plaque('plaque1', 'ManholeCover001', (.012, .012, .976), .95); plaque('plaque2', 'ManholeCover009', (.055, .055, .89), .9); plaque('plaque3', 'ManholeCover008', (.012, .012, .976), 1.0); plaque('plaque4', 'ManholeCover006', (.03, .03, .94), .9)
g = lit('Grate002', 'Color'); o = lit('Grate002', 'Opacity'); pose('grille', rgba(g, o if o is not None else np.ones(g.shape[:2], np.float32)), 320, 200)
g = lit('Grate001', 'Color'); h = g.shape[0]; pose('avaloir', rgba(g[int(.27 * h):int(.73 * h), int(.27 * h):int(.73 * h)] * .8, np.ones((int(.73 * h) - int(.27 * h),) * 2, np.float32)), 200, 200)
g = lit('ManholeCover007', 'Color'); o = lit('ManholeCover007', 'Opacity'); pose('tampon', rgba(g * .85, np.ones(g.shape[:2], np.float32) if o is None else o), 240, 200)
# feuilles mortes
for k, s in enumerate(['ScatteredLeaves004', 'ScatteredLeaves006', 'ScatteredLeaves003']):
    c, o = lit(s, 'Color'), lit(s, 'Opacity'); n = c.shape[0]; m = o[:, :, 0] * (cv2.GaussianBlur((bruit(n, 60) > .42).astype(np.float32), (0, 0), 8) if k == 1 else 1)
    f = rond(n, .98, n * .22) if k == 1 else 1; m = m * (np.float32(1) if k != 1 else (f > rng.random((n, n)) * .3)); d = cv2.dilate(c * o, np.ones((5, 5))); c = np.where(o > .5, c, d) * .9; pose(f'feuilles{k + 1}', rgba(c, np.asarray(m, np.float32)), 440, 440)
# fissures bouchées au bitume, rustines, taches
def fissure(n, w):
    im = np.zeros((w * 2, n * 2), np.uint8); y = w; p = [(0, y)]; 
    for x in range(12, n * 2, 12): y = np.clip(y + rng.normal(0, 5), 12, w * 2 - 12); p.append((x, int(y)))
    cv2.polylines(im, [np.array(p)], False, 255, 7, cv2.LINE_AA)
    for _ in range(4):
        i = rng.integers(8, len(p) - 8); q = [p[i]]; dy = rng.choice([-1, 1])
        for _ in range(rng.integers(4, 12)): q.append((q[-1][0] + int(rng.normal(6, 5)), q[-1][1] + int(dy * abs(rng.normal(6, 4)))))
        cv2.polylines(im, [np.array(q)], False, 230, 5, cv2.LINE_AA)
    a = cv2.resize(im, (n, w), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; return a
for k in range(3):
    a = fissure(640, 96); pose(f'fissure{k + 1}', rgba(np.full((96, 640, 3), (.075, .07, .07), np.float32), a * .9), 660, 108)
for k in range(2):
    n = 256; b = bruit(n, 30) * .5 + bruit(n, 9) * .3 + bruit(n, 1.0) * .4; c = np.repeat((.115 + .07 * k + .05 * b + .05 * rng.random((n, n)))[:, :, None], 3, 2).astype(np.float32); m = np.zeros((n, n), np.float32); cv2.rectangle(m, (9, 9), (n - 10, n - 10), 1, -1); w = (bruit(n, 7) - .5) * 9; X, Y = np.meshgrid(np.arange(n), np.arange(n)); m = cv2.remap(m, (X + w).astype(np.float32), (Y + w.T).astype(np.float32), 1)
    j = np.clip(m - cv2.erode(m, np.ones((9, 9))), 0, 1); c = c * (1 - j[:, :, None] * .75); pose(f'rustine{k + 1}', rgba(c, m * .93), 256, 256)
for k in range(3):
    n = 256; b = bruit(n, 26) + .5 * bruit(n, 8); m = np.clip((b - b.mean() - .02) * 4, 0, 1) * rond(n, .95, 90); pose(f'tache{k + 1}', rgba(np.full((n, n, 3), (.05, .05, .055), np.float32), m * [.55, .4, .3][k]), 220, 220)
n = 256; m = np.zeros((n, n), np.float32)
for _ in range(38): cv2.circle(m, tuple(int(v) for v in rng.integers(6, n - 6, 2)), int(rng.integers(1, 4)), float(rng.uniform(.35, .8)), -1, cv2.LINE_AA)
pose('gommes', rgba(np.full((n, n, 3), (.10, .10, .11), np.float32), m), 256, 256)
c = lit('TactilePaving002', 'Color'); r = lit('TactilePaving002', 'NormalGL'); k = c.shape[0] // 2; s = c[:k, :k] * (.72 + .55 * (r[:k, :k, 1:2] - .5) * 1.4); pose('podotactile', rgba(np.clip(s * .86, 0, 1), np.ones((k, k), np.float32)), 256, 256)
# pictogrammes peints (blancs, usés)
F = lambda t: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf', t)
def picto(nom, dessine, l, h, W, H):
    im = Image.new('L', (W * 2, H * 2), 0); dessine(ImageDraw.Draw(im), 2); a = cv2.resize(np.asarray(im, np.float32) / 255, (W, H), interpolation=cv2.INTER_AREA)
    m = max(W, H); u = cv2.resize(bruit(m, 14) * .4 + bruit(m, 3) * .35 + bruit(m, 1.0) * .45, (W, H)); a = a * np.clip(1.15 - np.clip((u - .52) * 3.2, 0, .85), 0, .95); pose(nom, rgba(np.full((H, W, 3), .86, np.float32), a.astype(np.float32)), l, h)
def texte(t, taille, etire=1.0):
    def f(d, k):
        fo = F(taille * k); b = d.textbbox((0, 0), t, font=fo); q = Image.new('L', (b[2] - b[0] + 8, b[3] - b[1] + 8), 0); ImageDraw.Draw(q).text((4 - b[0], 4 - b[1]), t, font=fo, fill=255); im = d._image; q = q.resize((im.width - 12 * k, im.height - 12 * k)); im.paste(q, (6 * k, 6 * k))
    return f
picto('BUS', texte('BUS', 90), 160, 256, 148, 244); picto('30', texte('30', 90), 160, 256, 148, 244); picto('LIVRAISON', texte('LIVRAISON', 60), 420, 100, 408, 88); picto('PAYANT', texte('PAYANT', 60), 260, 100, 248, 88)
def velo(d, k):
    s = lambda *p: [tuple(int(v * k) for v in q) for q in p]; e = 7 * k
    for c in ((38, 118), (122, 118)): d.ellipse([(c[0] - 28) * k, (c[1] - 28) * k, (c[0] + 28) * k, (c[1] + 28) * k], outline=255, width=e)
    for a, b in (((38, 118), (62, 66)), ((62, 66), (108, 66)), ((108, 66), (122, 118)), ((62, 66), (82, 118)), ((82, 118), (108, 66)), ((38, 118), (82, 118)), ((108, 66), (102, 46)), ((102, 46), (120, 46)), ((62, 66), (57, 52)), ((46, 52), (68, 52))): d.line(s(a, b), fill=255, width=e)
picto('velo', velo, 220, 220, 160, 160)
def fleche(t):
    def f(d, k):
        p = lambda L: d.polygon([(int(x * k), int(y * k)) for x, y in L], fill=255)
        if 's' in t: p([(56, 240), (56, 80), (36, 80), (64, 8), (92, 80), (72, 80), (72, 240)])
        else: p([(56, 240), (56, 120), (72, 120), (72, 240)])
        if 'g' in t: p([(72, 150), (72, 126), (40, 96), (40, 74), (8, 104), (40, 138), (40, 118)])
        if 'd' in t: p([(56, 150), (56, 126), (88, 96), (88, 74), (120, 104), (88, 138), (88, 118)])
    return f
for t in ('s', 'g', 'd', 'sg', 'sd'): picto('fleche_' + t, fleche(t), 136, 256, 128, 248)
def fauteuil(d, k):
    e = 9 * k; d.ellipse([52 * k, 8 * k, 74 * k, 30 * k], fill=255); d.line([(64 * k, 34 * k), (66 * k, 78 * k), (104 * k, 78 * k), (118 * k, 118 * k), (132 * k, 114 * k)], fill=255, width=e, joint='curve'); d.line([(66 * k, 54 * k), (96 * k, 54 * k)], fill=255, width=e); d.arc([28 * k, 60 * k, 100 * k, 132 * k], 20, 265, fill=255, width=e)
picto('fauteuil', fauteuil, 180, 180, 160, 144)
im = (np.clip(at[:, :, [2, 1, 0, 3]], 0, 1) * 255).astype(np.uint8)
# la couleur déborde sous la transparence (évite les liserés)
a = im[:, :, 3]; c = im[:, :, :3].astype(np.float32); w = (a > 8).astype(np.float32); s = cv2.GaussianBlur(c * w[:, :, None], (0, 0), 5) / np.maximum(cv2.GaussianBlur(w, (0, 0), 5), 1e-3)[:, :, None]; im[:, :, :3] = np.where(w[:, :, None] > 0, c, np.clip(s, 0, 255))
Image.fromarray(im, 'RGBA').save(RAC + '/public/assets/rues/decalques.webp', quality=82, alpha_quality=88, method=6, exact=True)
json.dump(R, open(RAC + '/tools/sol/atlas.json', 'w')); print(len(R), cur, os.path.getsize(RAC + '/public/assets/rues/decalques.webp') // 1024, 'Ko')
v = im[:, :, :3] * (a[:, :, None] / 255.) + 90 * (1 - a[:, :, None] / 255.); cv2.imwrite('/tmp/atlas.jpg', v[:, :, ::-1][::2, ::2])
