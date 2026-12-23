"""Bibliothèque de matériaux du jeu, à partir des photos ambientCG (CC0).
   tools/verrou.sh python3 tools/rendu/materiaux.py            -> public/assets/mat/haute_*.pk, legere.pk, table.json (dans haute_0)
   python3 tools/rendu/materiaux.py apercu a.jpg nom nom …     -> planche des images finales
Chaque matériau donne trois images : c = couleur, n = normale x | normale y (gris, côte à côte), r = rugosité | occlusion | hauteur (gris, demi-taille)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ville'))
import numpy as np, cv2, acg
from concurrent.futures import ThreadPoolExecutor
RAC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SORTIE = os.path.join(RAC, 'public', 'assets', 'mat'); N = 1024
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055).astype(np.float32)
hexa = lambda h: lin(np.array([int(h[k:k + 2], 16) for k in (0, 2, 4)], np.float32) / 255)
LUM = np.array([.2126, .7152, .0722], np.float32)

def flou(a, s):
    """flou gaussien qui boucle (textures répétables)"""
    p = int(min(3 * s, N)); b = cv2.copyMakeBorder(a, p, p, p, p, cv2.BORDER_WRAP)
    f = max(1, int(s / 6)); h, w = b.shape[:2]
    if f > 1: b = cv2.resize(b, (w // f, h // f), interpolation=cv2.INTER_AREA)
    b = cv2.GaussianBlur(b, (0, 0), s / f)
    if f > 1: b = cv2.resize(b, (w, h), interpolation=cv2.INTER_CUBIC)
    return b[p:p + a.shape[0], p:p + a.shape[1]]

def charge(i):
    """couleur linéaire RVB, normale xyz, rugosité, occlusion, hauteur en 1024 x 1024 (les photos 1024 x 512 sont doublées)"""
    def f(q, d):
        x = acg.carte(i, q)
        if x is None: return np.full((N, N, 3), d, np.float32)
        x = x[..., ::-1].astype(np.float32) / 255
        if x.shape[0] * 2 == x.shape[1]: x = np.vstack([x, x])
        return x if x.shape[:2] == (N, N) else cv2.resize(x, (N, N), interpolation=cv2.INTER_AREA)
    c, n = lin(f('Color', .5)), f('NormalGL', .5) * 2 - 1
    if acg.carte(i, 'NormalGL') is None: n[..., 2] = 1
    return dict(c=c, n=n, r=f('Roughness', .7)[..., 1], o=f('AmbientOcclusion', 1.)[..., 1], h=f('Displacement', .5)[..., 1])

def normale(h, amp):
    """normale d'une carte de hauteur (en pixels de relief)"""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * amp; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * amp
    n = np.dstack([-dx, -dy, np.ones_like(h)]); return n / np.linalg.norm(n, axis=2, keepdims=True)
def ajoute(n, m):
    """combine deux normales (udn)"""
    r = np.dstack([n[..., 0] / np.maximum(n[..., 2], .2) + m[..., 0] / np.maximum(m[..., 2], .2), n[..., 1] / np.maximum(n[..., 2], .2) + m[..., 1] / np.maximum(m[..., 2], .2), np.ones(n.shape[:2], np.float32)])
    return r / np.linalg.norm(r, axis=2, keepdims=True)

def bruit(graine, *octaves):
    """bruit doux répétable, moyenne 0, écart type 1. octaves = [(taille en px, poids)…]"""
    g = np.random.default_rng(graine); s = np.zeros((N, N), np.float32)
    for t, p in octaves:
        b = flou(g.standard_normal((N, N)).astype(np.float32), t); s += p * b / b.std()
    return (s - s.mean()) / s.std()

def assises(src, taille, rangs, lmin, lmax, joint=.006, chanfrein=.010, graine=3, var=.10, joint_teinte=None, bosse=0., relief=.012):
    """Mur en pierre de taille : blocs découpés dans une photo de pierre, joints fins, arêtes adoucies, teinte propre à chaque bloc."""
    g = np.random.default_rng(graine); px = N / taille
    haut = g.uniform(.92, 1.08, rangs); haut = np.round(np.cumsum(haut) / haut.sum() * N).astype(int); y0 = np.r_[0, haut[:-1]]
    C, Nn, Ru, D, H = np.zeros((N, N, 3), np.float32), np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32), np.full((N, N), 1e3, np.float32), np.zeros((N, N), np.float32)
    for y, y1 in zip(y0, haut):
        L = []; 
        while sum(L) < taille - lmin * .6: L.append(g.uniform(lmin, lmax))
        xs = np.round(np.cumsum(L) / sum(L) * N).astype(int); x0 = np.r_[0, xs[:-1]]; dec = int(g.integers(0, N))
        for a, b in zip(x0, xs):
            w, h = b - a, y1 - y; col = (np.arange(a, b) + dec) % N; ox, oy = g.integers(0, N, 2); fl = g.random() < .5
            sx = (np.arange(w) + ox) % N; sy = (np.arange(h) + oy) % N; sx = sx[::-1] if fl else sx
            t = np.exp(g.normal(0, var)) * (1 + g.normal(0, .025, 3)); br = np.ix_(np.arange(y, y1), col); s = np.ix_(sy, sx)
            C[br] = src['c'][s] * t; m = src['n'][s].copy(); m[..., 0] *= -1 if fl else 1; Nn[br] = m; Ru[br] = src['r'][s] + g.normal(0, .02)
            xx, yy = np.meshgrid(np.minimum(np.arange(w), w - 1 - np.arange(w)) + .5, np.minimum(np.arange(h), h - 1 - np.arange(h)) + .5)
            D[br] = np.minimum(xx, yy); H[br] = g.normal(0, .12) + bosse * (1 - ((np.linspace(-1, 1, w)[None] ** 4 + np.linspace(-1, 1, h)[:, None] ** 4) * .5))
    irr = bruit(graine + 9, (3, 1), (10, 1)) * .0016 * px                  # bords pas tirés au cordeau
    d = D + irr; j = joint * px * .5; ch = chanfrein * px
    k = np.clip((d - j) / ch, 0, 1); k = k * k * (3 - 2 * k); jt = np.clip(1 - (d - j) / 1.2, 0, 1)
    h = k * (1 + .25 * H) + .10 * src['h']; nn = ajoute(Nn, normale(h, relief * px)); Cj = src['c'].mean((0, 1)) * (.62 if joint_teinte is None else 1) if joint_teinte is None else hexa(joint_teinte)
    C = C * (1 - jt[..., None]) + Cj * jt[..., None] * (1 + .08 * bruit(graine + 5, (2, 1))[..., None]); C *= (1 - .18 * (1 - k) * (1 - jt))[..., None]
    o = 1 - .55 * (1 - k); return dict(c=C, n=nn, r=np.clip(Ru + .08 * jt, 0, 1), o=o, h=np.clip(h / h.max(), 0, 1))

def zinc(src):
    """couverture en zinc à joints debout, un joint tous les 50 cm (2 bandes sur 1 m), coulures verticales"""
    x = (np.arange(N) + .5) / N; d = np.abs(((x * 2 + .5) % 1) - .5) / 2   # distance au joint, en m
    p = 1 - np.clip((d - .008) / .010, 0, 1); p = p * p * (3 - 2 * p); h = np.repeat(p[None], N, 0).astype(np.float32)
    b = bruit(4, (60, 1), (18, .6)); cv = cv2.blur(cv2.copyMakeBorder(bruit(8, (2.5, 1)), 120, 120, 0, 0, cv2.BORDER_WRAP), (1, 201))[120:-120]; cv /= cv.std()
    tasse = np.repeat((1 - .30 * np.exp(-((d - .012) / .014) ** 2))[None], N, 0); c = src['c'] * (1 + .05 * b + .045 * cv)[..., None] * tasse[..., None]
    gond = bruit(12, (90, 1), (45, .5)) * .8
    return dict(c=c, n=ajoute(src['n'], ajoute(normale(h, 22), normale(gond, 1.6))), r=np.clip(src['r'] + .05 * b + .04 * cv, 0, 1), o=np.repeat((1 - .45 * np.exp(-((d - .014) / .02) ** 2))[None], N, 0).astype(np.float32), h=h)

def craquele(a, b, k=.42):
    """asphalte usé : grain de a, fissures fines de b, seulement par plaques"""
    m = np.clip((bruit(31, (110, 1), (45, .5)) - .75) * 1.1, 0, 1); h = b['h'] - flou(b['h'], 14); f = np.clip(-h / max(h.std(), 1e-4) - .9, 0, 1.4) / 1.4 * m * k; c = a['c'] * (1 - .75 * f)[..., None]
    q = m[..., None] * k; n = ajoute(a['n'], np.dstack([b['n'][..., :2] * q, np.ones((N, N), np.float32)])); return dict(c=c, n=n, r=a['r'], o=1 - .5 * f, h=np.clip(.85 * (1 - f) + .15 * a['h'], 0, 1))
def melange(a, b, m):
    m3 = m[..., None]; return dict(c=a['c'] * (1 - m3) + b['c'] * m3, n=a['n'] * (1 - m3) + b['n'] * m3, r=a['r'] * (1 - m) + b['r'] * m, o=a['o'] * (1 - m) + b['o'] * m, h=a['h'] * (1 - m) + b['h'] * m)

# nom : source, taille réelle (m), couleur moyenne visée (sRGB), contraste, écarts de teinte gardés, aplanissement des grandes taches,
#       rugosité moyenne, contraste de rugosité, force de la normale, métal, options lues par le shader (al = tirage aléatoire anti-répétition, ma = variation à grande échelle, pa = profondeur parallaxe en m)
T = {
 'pierre_doree':        dict(s='Rock054', t=1.3, c='C8B48E', k=1.15, h=.65, p=.5, r=.86, n=1.5, al=1, ma=.55),
 'pierre_grise':        dict(s=lambda: charge('Marble018') | {q: charge('Rock054')[q] for q in 'nrh'}, t=1.4, c='C6BEAF', k=.75, h=.6, p=.4, r=.82, n=1.6, al=1, ma=.5),
 'pierre_doree_assise': dict(s=lambda: assises(prep('Rock054', 'C8B48E', 1.2, .8, .4), 2.4, 7, .42, .85, graine=11, var=.075, joint_teinte='B3A486'), t=2.4, c='C8B48E', k=1, h=1, p=0, r=.86, n=1.1, ma=.55, pa=.006),
 'pierre_grise_assise': dict(s='Bricks024', t=2.6, c='C9C1B2', k=1.05, h=.7, p=.3, r=.85, n=.75, ma=.5, pa=.006),
 'enduit':              dict(s='PaintedPlaster017', t=2.6, c='E6E4DF', k=1.3, h=.2, p=.3, r=.93, n=.9, al=1, ma=.7),
 'enduit_vieux':        dict(s=lambda: melange(charge('PaintedPlaster004'), charge('Plaster006'), np.full((N, N), .45, np.float32)), t=2.8, c='E0DCD3', k=.85, h=.10, p=.15, r=.93, n=1.3, al=1, ma=1.),
 'beton':               dict(s='Concrete034', t=2.4, c='A9A69F', k=1.1, h=.6, p=.4, r=.84, n=.8, al=1, ma=.6),
 'brique':              dict(s='Bricks086', t=1.9, c='A4664C', k=1, h=1, p=.4, r=.88, n=1, ma=.4, pa=.008),
 'moellon':             dict(s='Bricks083', t=2.6, c='B8A584', k=1.1, h=.9, p=.3, r=.9, n=1.2, ma=.4, pa=.018),
 'tuile_canal':         dict(s='RoofingTiles014B', t=4.4, c='A86F57', k=1.45, h=1.3, p=.35, r=.88, n=1.1, ma=.9, pa=.05),
 'tuile_plate':         dict(s='RoofingTiles015B', t=2.8, c='8F5E4B', k=1.3, h=.9, p=.4, r=.88, n=1, ma=.6),
 'ardoise':             dict(s='RoofingTiles003', t=2.0, c='565B63', k=.55, h=.5, p=.3, r=.62, n=.8, ma=.4),
 'zinc':                dict(s=lambda: zinc(charge('Metal054A')), t=1.0, c='8D9498', k=.9, h=.6, p=0, r=.50, n=1, me=.55, ma=.6),
 'toit_bitume':         dict(s='Asphalt023S', t=1.6, c='55544F', k=.8, h=.6, p=.6, r=.95, n=1.3, al=1, ma=.9),
 'bois':                dict(s='Wood060', t=1.1, c='7A573A', k=.9, h=.9, p=.4, r=.62, n=.8, ma=.2),
 'bois_peint':          dict(s='PaintedWood009A', t=1.3, c='E4E2DE', k=.5, h=.12, p=.5, r=.55, n=.8, ma=.25),
 'metal':               dict(s='Metal052B', t=1.2, c='A3A6A8', k=1, h=.5, p=.3, r=.38, n=.6, me=1., ma=.2),
 'metal_peint':         dict(s='Metal046A', t=1.0, c='E6E5E2', k=.45, h=.15, p=.5, r=.42, n=.5, ma=.2),
 'fonte':               dict(s='Metal046B', t=.8, c='35383B', k=.6, h=.4, p=.5, r=.52, n=1, me=.25, ma=.15),
 'asphalte':            dict(s='Asphalt015', t=1.5, c='4F5052', k=.75, h=.5, p=.9, r=.90, n=1, al=1, ma=.8, ro=1),
 'asphalte_use':        dict(s=lambda: craquele(charge('Asphalt020S'), charge('Asphalt021')), t=3.1, c='5E5D5B', k=.95, h=.6, p=.8, r=.92, n=1.2, al=1, ma=1., ro=1),
 'trottoir':            dict(s='Asphalt023S', t=1.4, c='74716D', k=.85, h=.6, p=.9, r=.93, n=1.3, al=1, ma=.8, ro=.5),
 'dalle_granit':        dict(s='PavingStones017', t=3.0, c='A6A29B', k=1.05, h=1, p=.5, r=.76, n=1.1, ma=.6, pa=.006),
 'pave':                dict(s='PavingStones046', t=2.3, c='918D86', k=1.05, h=1, p=.4, r=.74, n=1.2, ma=.5, pa=.018),
 'pave_vieux':          dict(s='PavingStones119', t=2.0, c='7D776C', k=1, h=.9, p=.4, r=.72, n=1.2, ma=.6, pa=.028),
 'bordure':             dict(s='Granite002A', t=.9, c='ABA7A0', k=.75, h=.8, p=.5, r=.74, n=1, al=1, ma=.7, nr='Concrete034'),
 'gore_rouge':          dict(s='Ground079L', t=1.9, c='B4745A', k=.9, h=.8, p=.9, r=.95, n=1.2, al=1, ma=.8),
 'herbe':               dict(s='Grass004', t=1.4, c='5F7337', k=.85, h=.9, p=.8, r=.92, n=1, al=1, ma=1.),
 'terre':               dict(s='Ground067', t=2.0, c='7C654C', k=1, h=.8, p=.6, r=.96, n=1.2, al=1, ma=.8),
 'gravier':             dict(s='Ground062S', t=1.6, c='B3A68D', k=1, h=.8, p=.8, r=.95, n=1.3, al=1, ma=.7),
 'tissu':               dict(s='Fabric036', t=.5, c='E2E1DE', k=.8, h=.2, p=.8, r=.94, n=1, ma=.15),
 'plastique':           dict(s='Plastic010', t=.6, c='E6E6E4', k=.4, h=.1, p=.8, r=.45, n=.6, ma=.1),
 'marbre':              dict(s='Marble001', t=1.6, c='DDD9CF', k=1, h=1, p=.3, r=.30, n=.5, al=1, ma=.2),
 'quai':                dict(s=lambda: assises(prep('Rock025', 'A79D88', 1.0, .9, .3), 3.6, 7, .8, 1.5, joint=.014, chanfrein=.03, graine=23, var=.13, joint_teinte='857D6C', bosse=.9, relief=.03), t=3.6, c='A79D88', k=1, h=1, p=0, r=.9, n=1.2, ma=1., pa=.02),
}
NEUTRES = ('enduit', 'enduit_vieux', 'bois_peint', 'metal_peint', 'tissu', 'plastique')

def teinte(c, cible, k, h, p):
    if p:
        L = c @ LUM; B = np.maximum(flou(c, 90), 1e-4); c = c * (c.mean((0, 1)) / B) ** p
    m = c.mean((0, 1)); L = np.maximum(c @ LUM, 1e-4); Lm = m @ LUM
    r = (L / Lm) ** k; q = ((c / L[..., None]) / (m / Lm)) ** h
    o = hexa(cible) * r[..., None] * q; return np.clip(o * (hexa(cible) / o.mean((0, 1))), 0, 1)
def prep(i, c, k, h, p):
    s = charge(i); s['c'] = teinte(s['c'], c, k, h, p); return s

def fabrique(nom):
    d = T[nom]; s = charge(d['s']) if isinstance(d['s'], str) else d['s']()
    if 'nr' in d: q = charge(d['nr']); s['n'] = q['n']; s['h'] = q['h']
    c = srgb(teinte(s['c'], d['c'], d['k'], d['h'], d['p']))
    n = s['n'].copy(); n[..., :2] -= n[..., :2].mean((0, 1)); n[..., :2] *= d['n'] / np.maximum(n[..., 2:], .25); n /= np.sqrt(1 + (n[..., :2] ** 2).sum(2))[..., None]
    r = np.clip(d['r'] + (s['r'] - s['r'].mean()) * .8, .04, 1); h = s['h']; a, b = np.percentile(h, [1, 99]); h = np.clip((h - a) / max(b - a, 1e-3), 0, 1)
    o = np.clip(s['o'] / np.percentile(s['o'], 95), 0, 1)
    return c, n, r, o, h

def octets(im, q): return cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
def images(nom, cote):
    c, n, r, o, h = fabrique(nom); R = lambda a, t: a if a.shape[0] == t else cv2.resize(a, (t, t), interpolation=cv2.INTER_AREA)
    u = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); dc = R(c, cote); d = cote // 2
    qc, qn = (76, 66) if cote == N else (70, 58)
    return dict(c=octets(u(dc)[..., ::-1], qc), n=octets(np.hstack([u(R(n[..., k], cote) * .5 + .5) for k in (0, 1)]), qn), r=octets(np.hstack([u(R(x, d)) for x in (r, o, h)]), 72)), (np.dstack([lin(c)]).mean((0, 1)))

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'apercu':
        L = []
        for nom in sys.argv[3:] or T:
            c, n, r, o, h = fabrique(nom); f = lambda a: cv2.resize(np.clip(a * 255, 0, 255).astype(np.uint8), (330, 330), interpolation=cv2.INTER_AREA)
            i = np.hstack([f(c[..., ::-1]), f(n[..., ::-1] * .5 + .5), f(np.dstack([h, r, o]))]); cv2.putText(i, nom, (8, 24), 0, .7, (0, 0, 0), 4); cv2.putText(i, nom, (8, 24), 0, .7, (255, 255, 255), 1); L.append(i)
        while len(L) % 2: L.append(np.zeros_like(L[0]))
        cv2.imwrite(sys.argv[2], np.vstack([np.hstack(L[k:k + 2]) for k in range(0, len(L), 2)]), [1, 85]); sys.exit()
    import json, paquet
    os.makedirs(SORTIE, exist_ok=True); noms = list(T); table = {}
    with ThreadPoolExecutor(2) as ex: tout = list(ex.map(lambda n: (images(n, N), images(n, N // 2)), noms))
    for i, n in enumerate(noms):
        d = T[n]; m = tout[i][0][1]; table[n] = dict(i=i, t=d['t'], me=d.get('me', 0), al=d.get('al', 0), ma=d.get('ma', .5), pa=d.get('pa', 0), ro=d.get('ro', 0), r=d['r'], neutre=int(n in NEUTRES), moy=[round(float(x), 4) for x in m])
    lots = [[]]; poids = 0
    for i, n in enumerate(noms):
        t = sum(len(b) for b in tout[i][0][0].values())
        if poids + t > 5e6: lots.append([]); poids = 0
        lots[-1].append(i); poids += t
    for f in os.listdir(SORTIE):
        if f.startswith(('haute_', 'legere_')): os.remove(os.path.join(SORTIE, f))
    meta = dict(cote=N, noms=noms, table=table, lots=len(lots))
    for k, l in enumerate(lots):
        it = {'meta': (meta, 'json')} if k == 0 else {}
        for i in l: it |= {f'{noms[i]}.{q}': (b, 'webp') for q, b in tout[i][0][0].items()}
        paquet.ecrit(os.path.join(SORTIE, f'haute_{k}.pk'), it)
    it = {'meta': (meta | dict(cote=N // 2, lots=1), 'json')}
    for i, n in enumerate(noms): it |= {f'{n}.{q}': (b, 'webp') for q, b in tout[i][1][0].items()}
    paquet.ecrit(os.path.join(SORTIE, 'legere_0.pk'), it)
    for f in sorted(os.listdir(SORTIE)): print(f, round(os.path.getsize(os.path.join(SORTIE, f)) / 1e6, 2), 'Mo')
