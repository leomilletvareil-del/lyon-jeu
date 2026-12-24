"""Arbres de Lyon, deuxième version : 22 modèles de 18 familles. Charpente à lobes (grosses branches, masses de feuillage séparées par des vides), troncs courbes et noueux, écorces vraies, rameaux de vraies feuilles.
usage : arbres2.py atlas | modeles | tout      -> public/assets/rues/ : feuilles2.webp, ecorces2.webp, ecorces2_n.webp, arbres2.pk, imposteurs2.webp, imposteurs2_n.webp
arbres2.pk : meta {modeles: {nom: {fam, h, y0, r, niv: [[[nv, ni] bois, [nv, ni] feuilles] x 2], pan: [largeur, hauteur], rang}}, familles, col, lig} ; <nom>_<niveau>_<b|f> : position int16 x4 (mm), normale int8 x3 + occlusion uint8 (x200), uv uint16 x2, indices uint16"""
import sys, os, json, cv2, glob, time
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI)); sys.path[:0] = [ICI, RAC + '/tools/ville']; import paquet
S = RAC + '/public/assets/rues/'; A = '/home/claude/raw/eq_rues/acg/'
# ---------- atlas des rameaux : 4 x 4 cases de 512 ; atlas des écorces : 5 bandes de 512 x 1024 ----------
CASES = {'platane': [0, 1], 'tilleul': [2, 3], 'marronnier': [4, 5], 'feuillu': [6, 7], 'chene': [8], 'sophora': [9, 10], 'saule': [11], 'aiguilles': [12, 13], 'cypres': [14], 'magnolia': [15]}
ECO = {'platane': 0, 'crevasse': 1, 'lisse': 2, 'pin': 3, 'bouleau': 4}
def lit(n, c): f = glob.glob(f'{A}{n}_*_{c}.jpg'); return cv2.imread(f[0]).astype(np.float32) / 255
def feuilles(n, aire=2500):
    c, o = lit(n, 'Color'), lit(n, 'Opacity')[:, :, 0]; k, lab, st, ce = cv2.connectedComponentsWithStats((o > .5).astype(np.uint8)); L = []
    for i in range(1, k):
        x, y, w, h, a = st[i]
        if a < aire: continue
        q = 6; x0, y0, x1, y1 = max(x - q, 0), max(y - q, 0), x + w + q, y + h + q; al = (o * (lab == i))[y0:y1, x0:x1]; f = np.dstack([c[y0:y1, x0:x1], al])
        if n in ('LeafSet019', 'LeafSet023', 'LeafSet012') and w > h: f = np.rot90(f, 1 if n != 'LeafSet023' else -1).copy()
        L.append(f)
    return L
def pose_feuille(im, f, x, an, s, teinte, sat, k, N):
    h, w = f.shape[:2]; M = cv2.getRotationMatrix2D((w / 2, h * .95), an, s); M[:, 2] += np.asarray(x) - [w / 2, h * .95]; g = cv2.warpAffine(f, M, (N, N), flags=cv2.INTER_AREA, borderValue=(0, 0, 0, 0))
    if g[:, [0, 1, -1, -2], 3].max() > .2 or g[[0, 1], :, 3].max() > .2: return
    c = g[:, :, :3]; gr = c.mean(2, keepdims=True); c = (gr * (1 - sat) + c * sat) * np.array(teinte, np.float32) * k; al = np.clip((g[:, :, 3:] - .3) * 1.8, 0, 1); om = cv2.GaussianBlur(al, (0, 0), 5)[:, :, None] * .30; im[:, :, :3] *= 1 - om * (im[:, :, 3:] > 0); im[:, :, :3] = im[:, :, :3] * (1 - al) + c * al; im[:, :, 3:] = np.maximum(im[:, :, 3:], al)
def grappe(L, genre, n, teinte, rng, taille, sat=.7, sombre=.68, N=512):
    """rameau : feuilles posées le long de brindilles ramifiées, le fond plus sombre ; contour irrégulier, trous"""
    im = np.zeros((N, N, 4), np.float32); P = []; nb = {'pleureur': 5, 'aiguille': 7}.get(genre, 6)
    for b in range(nb):
        u = (b - (nb - 1) / 2) / max(1, (nb - 1) / 2); a = np.pi / 2 + u * (.95 if genre != 'pleureur' else .30) + rng.normal(0, .09); l = N * rng.uniform(.50, .80) * (1 - .18 * abs(u)); co = rng.normal(0, .35); q = [np.array([N / 2, N * .95])]
        for t in np.linspace(.1, 1, 11): aa = a + co * t; q.append(q[-1] + np.array([np.cos(aa), -np.sin(aa)]) * l / 11)
        for i, (v, w) in enumerate(zip(q[:-1], q[1:])): cv2.line(im, tuple(int(z) for z in v), tuple(int(z) for z in w), (.09, .13, .16, 1.), max(1, 4 - i // 3), cv2.LINE_AA)
        P += [(x, a + co * t, t) for x, t in zip(q[2:], np.linspace(.2, 1, 10))]
    for k in range(n):
        x, a, t = P[rng.integers(len(P))]; z = k / n; kk = (sombre + (1.10 - sombre) * z) * rng.uniform(.84, 1.12); f = L[rng.integers(len(L))]; s = rng.uniform(*taille) * N / max(f.shape[:2]); an = np.degrees(a) - 90
        if genre == 'palme':
            an += rng.normal(0, 38); x = x + rng.normal(0, 14, 2)
            for j in range(7): pose_feuille(im, f, x, an + (j - 3) * 36, s * (1 - .13 * abs(j - 3) ** 1.2), teinte, sat, kk * (1 - .04 * abs(j - 3)), N)
        elif genre == 'penne':                                               # feuille composée : folioles par paires
            an += rng.normal(0, 40); d = np.array([-np.sin(np.radians(an)), -np.cos(np.radians(an))]); l = N * rng.uniform(.17, .25)
            for j in range(6): e = x + d * l * (j + .8) / 6; pose_feuille(im, f, e, an + 58, s, teinte, sat, kk, N); pose_feuille(im, f, e, an - 58, s, teinte, sat, kk, N)
            pose_feuille(im, f, x + d * l, an, s, teinte, sat, kk, N)
        elif genre == 'aiguille': pose_feuille(im, f, x, an + rng.normal(0, 26), s, teinte, sat, kk, N)
        elif genre == 'pleureur': pose_feuille(im, f, x + rng.normal(0, 5, 2), an + rng.choice([-1, 1]) * rng.uniform(12, 50), s, teinte, sat, kk, N)
        else: pose_feuille(im, f, x + rng.normal(0, N * .038, 2), an + rng.normal(0, 46), s, teinte, sat, kk, N)
    return im
def etale(im):
    """la couleur déborde sous le bord transparent : pas de liseré"""
    a = im[:, :, 3]; c = im[:, :, :3]; w = (a > .5).astype(np.float32); f = c * w[:, :, None]; acc, wa = f.copy(), w.copy()
    for s in (3, 9, 27, 60): g = cv2.GaussianBlur(f, (0, 0), s); h = cv2.GaussianBlur(w, (0, 0), s); m = (wa < .5) & (h > 1e-3); acc[m] = (g / np.maximum(h, 1e-4)[:, :, None])[m]; wa[m] = 1
    return np.dstack([acc, a])
def atlas():
    rng = np.random.default_rng(4); at = np.zeros((2048, 2048, 4), np.float32); F = {n: feuilles(n) for n in ('LeafSet010', 'LeafSet023', 'LeafSet018', 'LeafSet024', 'LeafSet016', 'LeafSet003', 'LeafSet013', 'LeafSet019', 'LeafSet022', 'LeafSet014')}; print({k: len(v) for k, v in F.items()})
    J = {'platane': ('LeafSet010', 'simple', 92, (.70, .76, .74), (.13, .20)), 'tilleul': ('LeafSet023', 'simple', 120, (.64, .62, .56), (.095, .145)), 'marronnier': ('LeafSet018', 'palme', 24, (.55, .60, .50), (.13, .17)), 'feuillu': ('LeafSet024', 'simple', 150, (.78, .74, .72), (.080, .12)), 'chene': ('LeafSet016', 'simple', 130, (.56, .56, .50), (.09, .14)), 'sophora': ('LeafSet003', 'penne', 34, (.78, .84, .78), (.050, .066)), 'saule': ('LeafSet013', 'pleureur', 150, (.72, .78, .70), (.13, .19)), 'aiguilles': ('LeafSet019', 'aiguille', 46, (.92, .88, .86), (.24, .36)), 'cypres': ('LeafSet019', 'aiguille', 90, (.66, .72, .66), (.16, .26)), 'magnolia': ('LeafSet022', 'simple', 80, (.42, .50, .46), (.13, .19))}
    for nom, l in CASES.items():
        o = J[nom]
        for v, k in enumerate(l): at[k // 4 * 512:k // 4 * 512 + 512, k % 4 * 512:k % 4 * 512 + 512] = etale(grappe(F[o[0]], o[1], o[2], o[3], rng, o[4]))
    im = (np.clip(np.dstack([at[:, :, 2::-1], at[:, :, 3]]), 0, 1) * 255).astype(np.uint8); Image.fromarray(im, 'RGBA').save(S + 'feuilles2.webp', quality=80, alpha_quality=88, method=6, exact=True); v = im[:, :, :3] * (im[:, :, 3:] / 255.) + 150 * (1 - im[:, :, 3:] / 255.); cv2.imwrite('/tmp/rues/feu2.jpg', cv2.resize(v[:, :, ::-1], (1024, 1024), interpolation=cv2.INTER_AREA))
    C, N = [], []; R = lambda n, q: cv2.resize(lit(n, q), (512, 1024), interpolation=cv2.INTER_AREA)
    # platane : plaques qui tombent, crème, olive et brun gris ; relief des plaques renforcé
    a, b = R('Bark009', 'Color'), R('Bark010', 'Color'); L = a.mean(2); g = cv2.GaussianBlur(np.tile(rng.standard_normal((1024, 512)).astype(np.float32), (3, 3)), (0, 0), 38)[1024:2048, 512:1024]; g = g / g.std() * .16 + (L - L.mean()) * 1.6 + cv2.GaussianBlur(L - b.mean(2), (0, 0), 3) * .5; m = np.clip((.02 - g) * 9, 0, 1)[:, :, None]; c = a * (1 - m) + (b * .92 + .02) * m; q = c.mean(2, keepdims=True); c = (q * .52 + c * .48) * np.array([.70, .755, .79], np.float32); c = np.clip((c - .10) * 1.12, 0, 1); C.append(c); n = R('Bark009', 'NormalGL') * 2 - 1; h = cv2.GaussianBlur(a.mean(2), (0, 0), 1.4); gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0) * -2.2, cv2.Sobel(h, cv2.CV_32F, 0, 1) * 2.2; n = np.dstack([n[:, :, 0], n[:, :, 1] + gy, n[:, :, 2] + gx]); n /= np.linalg.norm(n, axis=2, keepdims=True); N.append(n * .5 + .5)
    for q, t, s in (('Bark002', (.80, .80, .80), .55), ('Bark007', (.70, .73, .74), .5), ('Bark014', (.92, .88, .88), .8)): c = R(q, 'Color'); g = c.mean(2, keepdims=True); C.append((g * (1 - s) + c * s) * np.array(t, np.float32)); N.append(R(q, 'NormalGL'))
    w = np.full((1024, 512, 3), (.74, .78, .80), np.float32); w *= 1 + .06 * cv2.GaussianBlur(rng.standard_normal((1024, 512)).astype(np.float32), (0, 0), 9)[:, :, None] * 9; d = np.zeros((1024, 512), np.float32)
    for _ in range(130): x, y, l, e = rng.integers(0, 512), rng.integers(0, 1024), rng.integers(12, 90), rng.integers(1, 6); cv2.ellipse(d, (int(x), int(y)), (int(l), int(e)), rng.normal(0, 4), 0, 360, float(rng.uniform(.4, 1)), -1, cv2.LINE_AA)
    d = cv2.GaussianBlur(d, (0, 0), 1.2); C.append(w * (1 - d[:, :, None] * .82)); gx, gy = cv2.Sobel(d, cv2.CV_32F, 1, 0) * .5, cv2.Sobel(d, cv2.CV_32F, 0, 1) * -.5; n = np.dstack([np.ones_like(d), gy, gx]); n /= np.linalg.norm(n, axis=2, keepdims=True); N.append(n * .5 + .5)
    for L, f, q in ((C, 'ecorces2', 78), (N, 'ecorces2_n', 76)): Image.fromarray((np.clip(np.hstack(L), 0, 1) * 255).astype(np.uint8)[:, :, ::-1]).save(S + f + '.webp', quality=q, method=6)
    cv2.imwrite('/tmp/rues/eco2.jpg', np.clip(np.hstack(C), 0, 1) * 255); print({f: os.path.getsize(S + f) // 1024 for f in ('feuilles2.webp', 'ecorces2.webp', 'ecorces2_n.webp')})
# ---------- modèles : hauteur, bas du houppier, rayon, rayon du tronc, forme, feuille, écorce, rameaux (niveaux 0 et 1), taille des rameaux
E = {
 'platane_1': ('platane', 19, 5.2, 7.4, .46, 'etale', 'platane', 'platane', 1900, 380, 1.55), 'platane_2': ('platane', 17, 4.4, 6.3, .40, 'etale', 'platane', 'platane', 1700, 340, 1.50), 'platane_3': ('platane', 14, 4.3, 4.6, .30, 'ovale', 'platane', 'platane', 1250, 260, 1.40),
 'tilleul_1': ('tilleul', 13, 3.4, 4.4, .25, 'ovale', 'tilleul', 'lisse', 1500, 300, 1.20), 'tilleul_2': ('tilleul', 9.5, 2.8, 3.1, .17, 'ovale', 'tilleul', 'lisse', 950, 210, 1.10), 'marronnier_1': ('marronnier', 12, 3.0, 4.9, .32, 'dome', 'marronnier', 'crevasse', 1250, 280, 1.45),
 'erable_1': ('erable', 11.5, 2.9, 4.2, .21, 'dome', 'platane', 'lisse', 1350, 280, 1.15), 'erable_2': ('erable', 8, 2.4, 2.8, .13, 'ovale', 'platane', 'lisse', 800, 180, 1.05), 'chene_1': ('chene', 13, 2.8, 5.4, .31, 'dome', 'chene', 'crevasse', 1700, 330, 1.30), 'micocoulier_1': ('micocoulier', 11.5, 3.2, 4.8, .24, 'vase', 'feuillu', 'lisse', 1550, 300, 1.20), 'micocoulier_2': ('micocoulier', 9, 2.7, 3.4, .16, 'vase', 'feuillu', 'lisse', 1000, 220, 1.10),
 'sophora_1': ('sophora', 11, 3.0, 4.7, .24, 'vase', 'sophora', 'crevasse', 1500, 300, 1.30), 'fruitier_1': ('fruitier', 5.8, 1.7, 2.4, .11, 'dome', 'feuillu', 'lisse', 700, 160, .85), 'colonne_1': ('colonne', 9, 2.2, 1.7, .13, 'colonne', 'feuillu', 'lisse', 800, 180, .95), 'peuplier_1': ('peuplier', 20, 2.6, 2.6, .30, 'colonne', 'tilleul', 'crevasse', 1500, 300, 1.35),
 'cedre_1': ('cedre', 16, 2.6, 5.6, .40, 'etages', 'aiguilles', 'crevasse', 1500, 320, 1.55), 'pin_1': ('pin', 13, 5.6, 3.9, .24, 'parasol', 'aiguilles', 'pin', 950, 210, 1.30), 'cypres_1': ('cypres', 10, .5, 1.35, .15, 'flamme', 'cypres', 'crevasse', 800, 170, 1.10), 'bouleau_1': ('bouleau', 11.5, 2.8, 2.8, .13, 'ovale', 'feuillu', 'bouleau', 950, 210, 1.05), 'saule_1': ('saule', 9.5, 2.6, 4.3, .30, 'pleureur', 'saule', 'crevasse', 1100, 250, 1.75), 'magnolia_1': ('magnolia', 6.5, 1.3, 2.3, .12, 'ovale', 'magnolia', 'lisse', 650, 150, .95), 'jeune_1': ('jeune', 5.4, 2.1, 1.25, .055, 'ovale', 'feuillu', 'lisse', 260, 80, .80)}
FAM = ['platane', 'tilleul', 'marronnier', 'erable', 'chene', 'micocoulier', 'sophora', 'fruitier', 'colonne', 'peuplier', 'cedre', 'pin', 'cypres', 'bouleau', 'saule', 'magnolia', 'ginkgo', 'jeune']
def lobes(f, rng):
    """masses de feuillage : (centre x, y, z ; rayons horizontal, vertical), unités : rayon du houppier et hauteur du houppier"""
    L = []; an = lambda n, k, d=.25: k / n * 6.283 + rng.uniform(-d, d); a0 = rng.uniform(0, 6.28)
    def tour(n, y, d, rh, rv, j=.05):
        for k in range(n): a = a0 + an(n, k); dd = d * rng.uniform(.82, 1.14); s = rng.uniform(.82, 1.16); L.append((np.cos(a) * dd, y + rng.normal(0, j), np.sin(a) * dd, rh * s, rv * s))
    if f == 'etale': tour(6, .30, .60, .37, .19); a0 += .5; tour(5, .56, .50, .38, .19); tour(3, .80, .24, .34, .17); L.append((rng.normal(0, .06), .62, 0, .34, .24))
    elif f == 'vase': tour(5, .34, .50, .36, .20); a0 += .6; tour(6, .60, .58, .36, .19); tour(3, .83, .30, .32, .15)
    elif f == 'dome': tour(6, .22, .54, .38, .17); a0 += .5; tour(6, .46, .56, .38, .18); tour(4, .70, .34, .36, .18); L.append((0, .85, 0, .30, .15))
    elif f == 'ovale': tour(4, .18, .42, .42, .15); a0 += .7; tour(5, .42, .50, .42, .17); a0 += .4; tour(4, .66, .36, .40, .17); L.append((rng.normal(0, .08), .85, rng.normal(0, .08), .34, .14))
    elif f == 'colonne':
        for y in np.linspace(.08, .92, 9): t = 1 - .75 * max(0, y - .55) / .45; a = rng.uniform(0, 6.28); L.append((np.cos(a) * .26, y, np.sin(a) * .26, .72 * t * rng.uniform(.85, 1.15), .085))
    elif f == 'flamme':
        for y in np.linspace(.04, .95, 10): t = np.sin(np.pi * (.25 + .72 * y)) ** .8; a = rng.uniform(0, 6.28); L.append((np.cos(a) * .12 * t, y, np.sin(a) * .12 * t, .86 * t * rng.uniform(.9, 1.1), .085))
    elif f == 'etages':
        for i, y in enumerate(np.linspace(.10, .93, 8)): t = (1 - y) ** .55; n = 5 if y < .7 else 3; a0 += .7; tour(n, y, .56 * t, .40 * t + .06, .034, .012)
    elif f == 'parasol': tour(5, .40, .55, .38, .13); a0 += .6; tour(4, .68, .42, .40, .13); tour(2, .88, .15, .36, .10)
    elif f == 'pleureur': tour(7, .60, .60, .36, .22); tour(4, .82, .30, .36, .14)
    return np.array(L)
def squelette(nom, rng):
    fam, h, y0, r, rt, f, *_ = E[nom]; Hh = h - y0; Lo = lobes(f, rng); C = Lo[:, :3] * [r, Hh, r] + [0, y0, 0]; Ra = np.stack([Lo[:, 3] * r, Lo[:, 4] * Hh, Lo[:, 3] * r], 1); P = []
    for c, q in zip(C, Ra): n = int(16 + 40 * (q[0] * q[1] * q[2]) ** .5); u = rng.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; P.append(c + u * q * rng.uniform(.25, 1., n)[:, None] ** .5)
    P = np.concatenate(P); P = P[P[:, 1] < h * 1.02]; pas = max(.24, h / 52); axe = f in ('colonne', 'flamme', 'etages'); top = y0 * .86 if not axe else h * .95; n = max(4, int(top / pas)); t = np.linspace(0, 1, n)
    k = rng.normal(0, 1, (3, 2)); am = (.022 if axe else .035) * top; dx = am * (k[0] * np.sin(np.pi * t)[:, None] + .55 * k[1] * np.sin(2.3 * np.pi * t)[:, None] + .25 * k[2] * np.sin(5 * np.pi * t)[:, None]); V = [np.array([a, b * top, c]) for (a, c), b in zip(dx, t)]; par = [-1] + list(range(n - 1)); niv = [0] * n; ch = [b.copy() for b in V]
    ordre = np.argsort(C[:, 1] + rng.normal(0, .3, len(C))); haut = max(1, int(n * (.74 if not axe else .0)))
    for i in ordre:                                                          # une charpentière par masse : part raide, s'ouvre, se courbe
        c = C[i]; cand = [q for q in range(haut if not axe else 1, n) if V[q][1] < c[1] - .1] or [n - 1]; b = cand[-1] if axe else cand[int(rng.integers(max(0, len(cand) - max(2, n // 6)), len(cand)))]; o = V[b]; d = c - o; l = np.linalg.norm(d)
        if l < pas: continue
        m1 = o + np.array([d[0] * .22, d[1] * .55, d[2] * .22]) if not axe else o + d * [.5, .7, .5]; m1 += rng.normal(0, .05 * l, 3); p = b; m = max(3, int(l / pas))
        for s in np.linspace(0, 1, m + 1)[1:]: q = (1 - s) ** 2 * o + 2 * s * (1 - s) * m1 + s * s * c + rng.normal(0, .028, 3) * pas * 3 * np.sin(np.pi * s); V.append(q); par.append(p); p = len(V) - 1
    act = np.ones(len(P), bool); di, dk = max(1.5, r * .5), pas * 1.5
    for it in range(120):
        T = cKDTree(np.array(V)); d, i = T.query(P[act]); m = d < di
        if not m.any(): break
        D = {}
        for q, k_ in zip(P[act][m], i[m]): D.setdefault(int(k_), []).append((q - V[k_]) / max(np.linalg.norm(q - V[k_]), 1e-6))
        n0 = len(V)
        for k_, l in D.items():
            v = np.mean(l, 0) + rng.normal(0, .13, 3) + [0, .05, 0]; q = V[k_] + v / max(np.linalg.norm(v), 1e-6) * pas
            if T.query(q)[0] > pas * .42: V.append(q); par.append(k_)
        if len(V) == n0: break
        d, _ = cKDTree(np.array(V)).query(P[act]); z = np.where(act)[0]; act[z[d < dk]] = False
        if not act.any(): break
    V, par = np.array(V), np.array(par); enf = np.bincount(par[1:], minlength=len(V)); R = np.zeros(len(V)); e = 2.3; ordre = np.argsort(-np.arange(len(V)))
    for k_ in ordre[:-1]:
        if enf[k_] == 0: R[k_] = .011 ** e
        R[par[k_]] += R[k_]
    R = R ** (1 / e); R *= rt * .80 / R[0]; R = np.maximum(R, .007); s = np.arange(n); R[s] = np.maximum(R[s], rt * (1 - (.30 if not axe else .92) * V[s, 1] / top)); return V, par, R, enf, C, Ra
def tubes(V, par, R, enf, rmin, niv, ec, h, rng):
    """branches en tubes ; troncs et charpentières noueux, écorce enroulée un nombre entier de fois"""
    ench = {}; [ench.setdefault(int(par[k]), []).append(k) for k in range(1, len(V))]; P, N, U, I, O = [], [], [], [], []; b = 0; deb = [(0, None)]; ph = rng.uniform(0, 6.28, 6)
    while deb:
        k, p = deb.pop(); c = ([p] if p is not None else []) + [k]
        while k in ench:
            l = sorted(ench[k], key=lambda q: -R[q]); deb += [(q, k) for q in l[1:] if R[q] > rmin]; k = l[0]
            if R[k] > rmin or len(c) < 2: c.append(k)
        if len(c) < 2: continue
        r = R[c].copy(); X = V[c]
        if p is not None: r[0] = min(r[0], r[1] * 1.3)
        pas = (1 if p is None else 2 if r[0] > .06 else 4) if niv == 0 else (3 if r[0] > .1 else 6)
        if len(c) > pas + 1: q = list(range(0, len(c), pas)); q += [len(c) - 1] if q[-1] != len(c) - 1 else []; X, r = X[q], r[q]
        gros = p is None or r[0] > .14; tour = max(1, int(round(2 * np.pi * r[0] / 1.05))); n = (13 if p is None and r[0] > .2 else 9 if p is None else 7 if r[0] > .14 else 5 if r[0] > .07 else 3) if niv == 0 else (7 if p is None else 5 if r[0] > .12 else 3); n = max(n, 3 * tour) // tour * tour; na = n // tour; ang = np.concatenate([np.arange(na + 1) + a * na for a in range(tour)]) / n * 2 * np.pi; uu = np.tile(np.arange(na + 1) / na, tour) * min(1, 2 * np.pi * r[0] / 1.05 if tour == 1 else 1); m = len(ang)
        t = np.gradient(X, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1), 1e-9)[:, None]; up = np.array([1., 0, 0]) if abs(t[0][0]) < .8 else np.array([0, 0, 1.]); v = 0; u0 = rng.random() * .9 if uu.max() < .1 else 0
        for j in range(len(X)):
            x = np.cross(up, t[j]); x /= np.linalg.norm(x); y = np.cross(t[j], x); up = y; d = np.outer(np.cos(ang), x) + np.outer(np.sin(ang), y); rr = np.full(m, r[j]); hy = X[j][1]
            if gros and niv == 0: rr *= 1 + .055 * np.sin(2 * ang + ph[0] + hy * .9) + .045 * np.sin(3 * ang + ph[1] - hy * 1.7) + .03 * np.sin(5 * ang + ph[2] + hy * 2.6)      # section jamais ronde, bourrelets
            if p is None and hy < 1.1: e = (1 - hy / 1.1) ** 2.2; rr *= 1 + e * (.42 + .30 * np.sin(5 * ang + ph[3]) * (niv == 0))      # empattement et racines
            v += np.linalg.norm(X[j] - X[j - 1]) / 2.1 if j else 0; P.append(X[j] + d * rr[:, None]); N.append(d); U.append(np.stack([(ec + .006 + .988 * np.minimum(u0 + uu, 1)) / 5, np.full(m, v)], 1)); O.append(np.full(m, 1.))
        i0 = np.concatenate([np.arange(na) + a * (na + 1) for a in range(tour)])
        for j in range(len(X) - 1): i = i0 + j * m + b; I += [np.stack([i, i + 1, i + m + 1], 1), np.stack([i, i + m + 1, i + m], 1)]
        b += len(X) * m
    P, N, U, I = map(np.concatenate, (P, N, U, I)); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); g = (f * N[I[:, 0]]).sum(1) < 0; I[g] = I[g][:, ::-1]; nn = np.zeros_like(P); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); [np.add.at(nn, I[:, k], f) for k in range(3)]; nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-9)[:, None]; N = N * .35 + nn * .65; return P, N / np.linalg.norm(N, axis=1)[:, None], U, I
def rameaux(V, par, R, enf, C, Ra, nom, n, taille, rng):
    """cartes de feuilles aux extrémités ; normales gonflées depuis le centre de chaque masse, creux assombris"""
    fam, h, y0, r, rt, f, fe, *_ = E[nom]; ca = CASES[fe]; bout = np.where((R < .045) & (V[:, 1] > y0 * .75))[0]; po = (1 + 2.2 * (enf[bout] == 0)); D = np.linalg.norm((V[bout][:, None] - C[None]) / Ra[None], axis=2); po = po * np.where(D.min(1) < 1.15, 1, .35); c = rng.choice(bout, n, p=po / po.sum(), replace=n > len(bout)); i = np.arange(n); p = V[c] + rng.normal(0, taille * .16, (n, 3)); dv = V[c] - V[par[c]]; dv /= np.maximum(np.linalg.norm(dv, axis=1), 1e-6)[:, None]
    D = (p[:, None] - C[None]) / Ra[None]; q = np.linalg.norm(D, axis=2); k = q.argmin(1); pl = np.minimum(q[i, k], 1.25); nl = D[i, k] / Ra[k]; nl /= np.maximum(np.linalg.norm(nl, axis=1), 1e-6)[:, None]; cen = np.array([0, y0 + (h - y0) * .42, 0]); ec = (p - cen) / [r, (h - y0) * .56, r]; pc = np.minimum(np.linalg.norm(ec, axis=1), 1.15); ec /= np.maximum(np.linalg.norm(ec, axis=1), 1e-6)[:, None]
    if f == 'pleureur': d = nl * [.35, 0, .35] + rng.normal(0, .12, (n, 3)) + [0, -1, 0]
    elif f == 'etages': d = np.stack([ec[:, 0], np.full(n, -.06), ec[:, 2]], 1) + dv * .4 + rng.normal(0, .18, (n, 3)) * [1, .4, 1]
    elif f in ('flamme', 'colonne'): d = nl * .45 + rng.normal(0, .16, (n, 3)) + [0, .85, 0]
    else: d = dv * .55 + nl * .65 + rng.normal(0, .38, (n, 3)) + [0, -.16, 0]
    d /= np.linalg.norm(d, axis=1)[:, None]; w = np.cross(d, rng.normal(size=(n, 3)) if f != 'etages' else np.tile([0, 1., 0], (n, 1)) + rng.normal(0, .22, (n, 3))); w /= np.maximum(np.linalg.norm(w, axis=1), 1e-6)[:, None]; s = (taille * rng.uniform(.68, 1.22, n))[:, None]; fn = np.cross(w, d); b = rng.uniform(.05, .22, (n, 1)); X = np.stack([p - d * s * .12 - w * s / 2, p - d * s * .12 + w * s / 2, p + d * s * .9 + w * s / 2 - fn * s * b, p + d * s * .9 - w * s / 2 - fn * s * b * 1.6], 1)
    sg = np.sign((fn * nl).sum(1)); sg[sg == 0] = 1; no = nl[:, None] * .62 + ec[:, None] * .34 + [0, .30, 0] + (fn * sg[:, None])[:, None] * .30 + (X - p[:, None]) / taille * .22; no /= np.linalg.norm(no, axis=2)[:, :, None]; q = np.array(ca)[rng.integers(len(ca), size=n)]; mi = rng.random(n) < .5; uu = np.tile(np.array([[0, 1], [1, 1], [1, 0], [0, 0]], float), (n, 1, 1)); uu[mi, :, 0] = 1 - uu[mi, :, 0]; uu = uu * (.25 - .005) + np.stack([q % 4, q // 4], 1)[:, None] * .25 + .0025
    om = np.clip(.30 + .52 * pl ** 1.5 + .24 * pc ** 2, .32, 1.05) * (.82 + .20 * np.clip((p[:, 1] - y0) / (h - y0), 0, 1)) * rng.uniform(.84, 1.12, n); I = (np.array([[0, 1, 2], [0, 2, 3]])[None] + 4 * i[:, None, None]).reshape(-1, 3); return X.reshape(-1, 3), no.reshape(-1, 3), uu.reshape(-1, 2), np.repeat(om, 4), I
def modeles():
    from arbres_modeles import cuit
    TF = np.asarray(Image.open(S + 'feuilles2.webp').convert('RGBA'), np.float32) / 255; te = np.asarray(Image.open(S + 'ecorces2.webp').convert('RGB'), np.float32) / 255; TE = np.dstack([te, np.ones(te.shape[:2], np.float32)]); it, meta = {}, {}; CW, CH = 200, 250; COL = 8; LIG = -(-len(E) * 4 // COL); imc = np.zeros((CH * LIG, CW * COL, 4), np.float32); imn = np.zeros((CH * LIG, CW * COL, 3), np.float32) + .5
    for e, nom in enumerate(E):
        fam, h, y0, r, rt, f, fe, ec, n0, n1, ta = E[nom]; t0 = time.time(); V, par, R, enf, C, Ra = squelette(nom, np.random.default_rng(300 + e)); meta[nom] = dict(fam=fam, h=h, y0=y0, r=r, tronc=rt, rang=e, niv=[]); ob = lambda P: np.clip(.62 + P[:, 1] * .3, .62, 1) * np.clip(1.08 - .50 * (P[:, 1] - y0) / (h - y0), .5, 1)
        for niv in (0, 1):
            B = tubes(V, par, R, enf, .030 if niv == 0 else .085, niv, ECO[ec], h, np.random.default_rng(e)); F = rameaux(V, par, R, enf, C, Ra, nom, n0 if niv == 0 else n1, ta if niv == 0 else ta * 1.95, np.random.default_rng(50 + e)); d = []
            for part, P, N, U, O, I in (('b', B[0], B[1], B[2], ob(B[0]), B[3]), ('f', *F)): assert len(P) < 65536, nom; q = np.concatenate([np.round(P * 1000).clip(-32767, 32767).astype(np.int16), np.zeros((len(P), 1), np.int16)], 1).tobytes() + np.concatenate([np.round(N * 127).astype(np.int8).view(np.uint8), np.round(O * 200).clip(0, 255).astype(np.uint8)[:, None]], 1).tobytes() + (np.round(U * [65535, 2048] if part == 'b' else U * 65535).astype(np.int64) & 65535).astype(np.uint16).tobytes() + I.astype(np.uint16).tobytes(); it[f'{nom}_{niv}_{part}'] = (q, 'bin.gz'); d.append([len(P), I.size])
            meta[nom]['niv'].append(d)
            if niv == 0:
                Lm = max(2.3 * r, h * CW / CH) * 1.12; ech = CW * 2 / Lm; Hm = Lm * CH / CW; meta[nom]['pan'] = [round(Lm, 3), round(Hm, 3)]
                for vue in range(4):
                    a = vue * np.pi / 2 + .3; el = .14; ca, sa = np.cos(a), np.sin(a); M = np.array([[1, 0, 0], [0, np.cos(el), -np.sin(el)], [0, np.sin(el), np.cos(el)]]) @ np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]); col = np.zeros((CH * 2, CW * 2, 3)); nor = np.zeros_like(col); z = np.full((CH * 2, CW * 2), -1e9); al = np.zeros((CH * 2, CW * 2))
                    cuit(B[0] @ M.T, B[2], ob(B[0]), B[1] @ M.T, B[3], TE, .1, True, CW * 2, CH * 2, -Lm / 2, Hm * .985, ech, col, nor, z, al); cuit(F[0] @ M.T, F[2], F[3], F[1] @ M.T, F[4], TF, .45, False, CW * 2, CH * 2, -Lm / 2, Hm * .985, ech, col, nor, z, al); k = e * 4 + vue; x, y = (k % COL) * CW, (k // COL) * CH; al2 = cv2.resize(al, (CW, CH), interpolation=cv2.INTER_AREA); w = np.maximum(al2, 1e-3)[:, :, None]; imc[y:y + CH, x:x + CW, :3] = cv2.resize(col, (CW, CH), interpolation=cv2.INTER_AREA) / w; imc[y:y + CH, x:x + CW, 3] = al2; imn[y:y + CH, x:x + CW] = cv2.resize(nor, (CW, CH), interpolation=cv2.INTER_AREA) / w * .5 + .5
        print(nom, 'nœuds', len(V), 'triangles', [[q[1] // 3 for q in l] for l in meta[nom]['niv']], round(time.time() - t0, 1), 's', flush=True)
    a = imc[:, :, 3]; w = (a > .4).astype(np.float32)
    for im in (imc[:, :, :3], imn):
        f = im * w[:, :, None]; wa = w.copy(); im[wa < .5] = 0
        for s in (2, 6, 18, 50): g = cv2.GaussianBlur(f, (0, 0), s); q = cv2.GaussianBlur(w, (0, 0), s); m = (wa < .5) & (q > 1e-3); im[m] = (g / np.maximum(q, 1e-4)[:, :, None])[m]; wa[m] = 1
    im = (np.clip(imc, 0, 1) * 255).astype(np.uint8); Image.fromarray(im, 'RGBA').save(S + 'imposteurs2.webp', quality=80, method=6, exact=True); Image.fromarray((np.clip(imn, 0, 1) * 255).astype(np.uint8)).save(S + 'imposteurs2_n.webp', quality=74, method=6); f = S + 'arbres2.pk'; paquet.ecrit(f + '.tmp', {'meta': (dict(modeles=meta, familles=FAM, col=COL, lig=LIG), 'json'), **it}); os.replace(f + '.tmp', f)
    v = im[:, :, :3] * (im[:, :, 3:] / 255.) + np.array([190, 200, 215]) * (1 - im[:, :, 3:] / 255.); cv2.imwrite('/tmp/rues/imp2.jpg', v[:, :, ::-1]); print({q: os.path.getsize(S + q) // 1024 for q in ('arbres2.pk', 'imposteurs2.webp', 'imposteurs2_n.webp')})
if __name__ == '__main__':
    os.makedirs('/tmp/rues', exist_ok=True)
    if sys.argv[1] in ('atlas', 'tout'): atlas()
    if sys.argv[1] in ('modeles', 'tout'): modeles()
