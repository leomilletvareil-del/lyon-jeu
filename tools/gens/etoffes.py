"""Textures communes, dessinées par calcul : laine, doudoune, parka et accessoires (couleur en gris teintable + masque de teinte en alpha ; normale xy + rugosité en bleu).
usage : python3 tools/gens/etoffes.py  -> raw/eq_gens/fini/commun_*.png"""
from commun import *
from PIL import Image
S = 2048; F = BRUT + 'fini/'; rng = np.random.default_rng(5)

def bruit(h, w, fx, fy, oct=3, graine=0):
    """Bruit lisse périodique en x, fréquences en cycles sur l'image."""
    r = np.random.default_rng(graine); o = np.zeros((h, w), np.float32); a = 1; t = 0
    for k in range(oct):
        nx, ny = max(2, int(fx * 2 ** k)), max(2, int(fy * 2 ** k)); g = r.random((ny + 3, nx)).astype(np.float32); g = np.concatenate([g, g[:, :3]], 1)
        m = np.float32([[w / nx, 0, 0], [0, h / ny, 0]]); o += a * cv2.warpAffine(g, m, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); t += a; a *= .5
    return (o / t - .5) * 2
def flou(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def normale(H, force):
    """H en mètres-ish ; force = pixels par unité."""
    dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * .5 * force; dy = np.gradient(H, axis=0) * force; n = np.sqrt(1 + dx * dx + dy * dy); return -dx / n, dy / n
def sauve(nom, gris, masque, H, rug, force, teinte=None, taille=1024):
    """gris : détail autour de 0.5 (sRGB) ; teinte : image rgb pour les zones non teintables."""
    c = np.repeat(np.clip(gris, 0, 1)[..., None], 3, 2)
    if teinte is not None: c = np.where((masque < .5)[..., None], teinte, c)
    im = np.dstack([c, np.clip(masque, 0, 1)]); nx, ny = normale(H, force); n = np.dstack([nx * .5 + .5, ny * .5 + .5, np.clip(rug, 0, 1)])
    r = lambda x: cv2.resize((x * 255).astype(np.uint8), (taille, taille), interpolation=cv2.INTER_AREA)
    Image.fromarray(r(im), 'RGBA').save(F + f'commun_{nom}.png'); Image.fromarray(r(n)).save(F + f'commun_{nom}_n.png')

U, V = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S); U = U.astype(np.float32); V = V.astype(np.float32)
T = np.clip((V - .02) / .60, 0, 1); BUSTE = V < .64; M = np.clip((V - .66) / .32, 0, 1)      # T : 0 col, 1 ourlet ; M : 0 épaule, 1 poignet
trait = lambda d, l: np.exp(-(d / l) ** 2)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def boite_uv(u0, u1, t0, t1, r=.004):
    """Distance signée à un rectangle (u, t), positive dedans, en unités de u."""
    k = .6; return np.minimum(np.minimum(U - u0, u1 - U), np.minimum((T - t0) * k, (t1 - T) * k))

def laine():
    fin = bruit(S, S, 420, 420, 2, 1) * .5 + bruit(S, S, 900, 160, 1, 2) * .3 + bruit(S, S, 160, 900, 1, 3) * .3; meche = np.clip(bruit(S, S, 260, 90, 2, 4), .25, 1) - .25; pli = bruit(S, S, 14, 3, 3, 5) * sm(.45, 1, T) * BUSTE + bruit(S, S, 5, 12, 3, 6) * (~BUSTE) * .9
    H = fin * .10 + pli * 1.6; g = .5 + fin * .05 + meche * .10 + pli * .035; mas = np.ones((S, S), np.float32); rug = .92 + fin * .04; tei = np.zeros((S, S, 3), np.float32)
    # revers : deux grands pans jusqu'au premier bouton
    for s in (-1, 1):
        x = (U - .5) * s; bord = .078 * np.sin(np.clip((T - .055) / .34, 0, 1) * np.pi * .93) ** .55 * (1 - .28 * sm(.10, .40, T)); d = np.minimum(bord - x, np.minimum(x + .004, np.minimum((T - .055) * .5, (.395 - T) * .5))); cran = trait(T - .155 - (x - .05) * .6, .0045) * (x > .035) * (d > 0)
        e = sm(-.0015, .0035, d); H += e * 2.4 - cran * 2.2; g -= trait(d + .002, .0028) * .13 * BUSTE + cran * .14; g += e * .012
    ouv = (U - .5 - .040); m = (T > .38) & BUSTE; H += sm(-.002, .002, -ouv) * 1.6 * m * np.exp(-np.abs(ouv) / .02) * sm(.38, .42, T); g -= trait(ouv - .001, .0022) * .15 * m
    for s in (-1, 1):                                                 # poches à rabat, légèrement penchées
        u0 = .5 + s * .155; tt = T - s * (U - u0) * .10; d = np.minimum(np.minimum(U - u0 + .052, u0 + .052 - U), np.minimum((tt - .515) * .6, (.562 - tt) * .6)); e = sm(-.001, .003, d); H += e * 1.7 * BUSTE; g -= (trait(d + .0015, .0025) * .13) * BUSTE * (tt > .50)
    dos = np.minimum(U, 1 - U); H -= trait(dos, .0025) * .9 * BUSTE; g -= trait(dos, .002) * .10 * BUSTE; H += sm(-.002, .002, U - .012) * (U < .3) * sm(.76, .80, T) * BUSTE * 1.2 * np.exp(-np.abs(U - .012) / .02); g -= trait(U - .012, .002) * .16 * (T > .76) * BUSTE
    for t0 in (.41, .505, .60):
        for s in (-1, 1):
            r = np.hypot(U - .5 - s * .046 + .0, (T - t0) * .6 * 1.6); dd = r < .0105; H += sm(.0112, .0090, r) * 2.0 - sm(.0065, .0050, r) * .8; g -= trait(r - .0125, .003) * .10; mas[dd] = 0; tei[dd] = (.11, .095, .085); rug[dd] = .35
    ourlet = trait(T - .985, .0025) + trait(M - .955, .004) * (~BUSTE); g -= ourlet * .06; H -= ourlet * .7; pat = np.minimum(np.minimum(U - .62, .80 - U) * 1, np.minimum(M - .84, .885 - M) * .32) * (~BUSTE); e = sm(0, .003, pat); H += e * 1.4; g -= trait(pat, .0022) * .10 * (~BUSTE) * (U > .60) * (U < .82) * (M > .82) * (M < .9)
    sauve('manteau', g, mas, flou(H, 1.2), rug, 1.5, tei)

def doudoune():
    lig = 7.6; pos = T * lig + .035 * bruit(S, S, 6, 2, 2, 11); p = np.where(BUSTE, pos, M * 6.6 + .04 * bruit(S, S, 5, 3, 2, 12)); col = (T < .115) & BUSTE; p = np.where(col, T / .115 * 2, p); fr = np.abs((p % 1) - .5) * 2                 # 0 au milieu du boudin, 1 à la couture
    gonfle = np.sqrt(np.clip(1 - fr ** 2.6, 0, 1)); fronce = (bruit(S, S, 95, 9, 2, 13) * .55 + bruit(S, S, 210, 14, 1, 14) * .35) * sm(.25, .95, fr); mou = bruit(S, S, 22, 16, 3, 15)
    H = gonfle * 13 + fronce * 2.4 + mou * 2.0; g = .5 + (gonfle - .75) * .10 + fronce * .05 + mou * .035 - trait(fr - 1, .06) * .16; mas = np.ones((S, S), np.float32); rug = .46 + mou * .05 + trait(fr - 1, .1) * .2; tei = np.zeros((S, S, 3), np.float32)
    z = np.abs(U - .5); pl = sm(.0135, .0115, z) * BUSTE; H = H * (1 - pl) + pl * 7; g = g * (1 - pl) + pl * .43; dents = sm(.0042, .0034, z) * BUSTE; k = (np.sin(V * S * .55) > 0); H += dents * (1.5 + 1.2 * k); mas[dents > .5] = 0; tei[dents > .5] = (.16, .16, .17); rug[dents > .5] = .35
    for s in (-1, 1):
        u0 = .5 + s * (.135 + (T - .72) * .16); d = np.abs(U - u0); m = (T > .60) & (T < .83) & BUSTE; H -= trait(d, .004) * 6 * m; g -= trait(d, .0026) * .22 * m
    b = sm(.945, .955, T) * BUSTE; cotes = np.sin(U * 2 * np.pi * 170) * .5; H = H * (1 - b) + b * (4 + cotes * 1.2); g = g * (1 - b) + b * (.44 + cotes * .03); rug = rug * (1 - b) + b * .8; b2 = sm(.93, .945, M) * (~BUSTE); H = H * (1 - b2) + b2 * (4 + cotes * 1.0); g = g * (1 - b2) + b2 * .43; rug = rug * (1 - b2) + b2 * .8
    sauve('doudoune', g, mas, flou(H, 1.5), rug, 1.15, tei)

def parka():
    fin = np.sin((U + V * .5) * 2 * np.pi * 560) * .5 + bruit(S, S, 500, 500, 1, 21) * .4; mou = bruit(S, S, 9, 9, 4, 22); pli = bruit(S, S, 26, 7, 3, 23)
    H = fin * .10 + mou * 3.4 + pli * 1.7 * (sm(.35, .5, T) * sm(.72, .5, T) * BUSTE + .6 * (~BUSTE)); g = .5 + mou * .045 + pli * .03 + fin * .012; mas = np.ones((S, S), np.float32); rug = .80 + mou * .05; tei = np.zeros((S, S, 3), np.float32)
    def rabat(d, h=1.8, pique=True):
        nonlocal H, g
        H = H + sm(-.001, .0025, d) * h; g = g - trait(d + .0012, .0022) * .15
        if pique: g = g - trait(d - .0055, .0011) * .07; H = H - trait(d - .0055, .0012) * .6
    m = BUSTE; b1 = np.where(m, np.minimum(np.minimum(U - .468, .532 - U), (T - .085) * .6), -1); rabat(b1, 2.0)
    for t0 in np.linspace(.13, .93, 7):
        r = np.hypot(U - .482, (T - t0) * .6 * 1.35); H += sm(.0072, .0058, r) * 1.6; dd = r < .0066; mas[dd] = 0; tei[dd] = (.20, .19, .17); rug[dd] = .32
    for s in (-1, 1):
        u0 = .5 + s * .148; q = np.where(m, np.minimum(np.minimum(U - u0 + .066, u0 + .066 - U), np.minimum((T - .635) * .6, (.86 - T) * .6)), -1); rabat(q, 1.6); q = np.where(m, np.minimum(np.minimum(U - u0 + .070, u0 + .070 - U), np.minimum((T - .615) * .6, (.690 - T - .012 * np.abs(U - u0) / .066) * .6)), -1); rabat(q, 1.7); r = np.hypot(U - u0, (T - .668) * .8); H += sm(.0066, .0052, r) * 1.4; dd = r < .006; mas[dd] = 0; tei[dd] = (.20, .19, .17)
        q = np.where(m, np.minimum(np.minimum(U - u0 + .048, u0 + .048 - U), np.minimum((T - .285) * .6, (.325 - T) * .6)), -1); rabat(q, 1.2)
    co = trait(T - .475, .002) * m; g -= co * .12; H -= co * 1.4; H += trait(T - .475, .02) * bruit(S, S, 80, 6, 2, 24) * 2.2 * m; g -= trait(T - .985, .002) * .1 + trait(T - .965, .0012) * .06 * m; dos = np.minimum(U, 1 - U); g -= trait(T - .235, .0016) * .11 * (dos < .2) * m; H -= trait(T - .235, .002) * 1.0 * (dos < .2) * m
    g -= trait(M - .90, .0022) * .11 * (~m); H -= trait(M - .90, .003) * 1.2 * (~m); q = np.where(~m, np.minimum(np.minimum(U - .60, .78 - U), np.minimum(M - .915, .965 - M) * .32), -1); rabat(q, 1.2, False)
    sauve('parka', g, mas, flou(H, 1.2), rug, 1.4, tei)

def accessoires():
    from habits import REG
    g = np.full((S, S), .5, np.float32); H = np.zeros((S, S), np.float32); mas = np.ones((S, S), np.float32); rug = np.full((S, S), .85, np.float32); tei = np.zeros((S, S, 3), np.float32)
    def loc(n): x, y, l, h = REG[n]; a = (slice(int(y * S), int((y + h) * S)), slice(int(x * S), int((x + l) * S))); sh = g[a].shape; u, v = np.meshgrid((np.arange(sh[1]) + .5) / sh[1], (np.arange(sh[0]) + .5) / sh[0]); return a, u.astype(np.float32), v.astype(np.float32)
    def maille(n, nx, ny, cote=0):
        a, u, v = loc(n); x = u * nx; y = v * ny; fx = np.abs((x % 1) - .5) * 2; z = np.abs(np.sin((y + fx * .55) * np.pi)); h = (1 - fx ** 2) * .7 + z * .5; b = bruit(*u.shape, 7, 5, 3, 31)
        if cote: h = h + .9 * (np.sin(u * 2 * np.pi * cote) > 0) * 1.0
        H[a] = flou(h * 3.0 + b * 4, 1.0); g[a] = .40 + flou(h, .8) * .15 + b * .05; rug[a] = .95
    maille('tricot', 88, 44, 22); maille('bonnet', 120, 52, 30); a, u, v = loc('bonnet'); r = trait(v - .70, .012); g[a] -= r * .14; H[a] -= r * 5
    # sac à dos (face vue de l'arrière) : toile, fermetures, poche
    a, u, v = loc('sacados'); f = np.sin(u * 900) * np.sin(v * 900) * .5; b = bruit(*u.shape, 7, 7, 3, 32); h = f * .3 + b * 3; gg = .5 + f * .02 + b * .04
    for y0, e in ((.14, .006), (.50, .006)): t = trait(v - y0 - .02 * np.cos((u - .5) * 5), e); gg -= t * .25; h -= t * 3
    d = np.maximum(np.abs(u - .5) - .40, np.abs(v - .74) - .20); gg -= trait(d, .006) * .16; h += sm(.01, -.01, d) * 3; q = (np.abs(u - .5) < .03) & (np.abs(v - .08) < .035); gg[q] -= .12; H[a] = h; g[a] = gg; rug[a] = .78
    a, u, v = loc('cuir'); b = bruit(*u.shape, 90, 60, 3, 33); c = bruit(*u.shape, 6, 5, 3, 34); h = b * .8 + c * 3; gg = .5 + b * .025 + c * .05; d = np.minimum(np.minimum(u, 1 - u) * 1.6, .60 + .06 * np.sin(u * np.pi) - v); h += sm(-.004, .008, d) * 4; gg -= trait(d + .004, .008) * .2 + trait(d - .025, .004) * .08; H[a] = h; g[a] = gg; rug[a] = .48 + b * .06; q = np.hypot((u - .5) * 2, v - .60) < .035; ma = mas[a]; ma[q] = 0; mas[a] = ma; te = tei[a]; te[q] = (.55, .48, .33); tei[a] = te; rr = rug[a]; rr[q] = .3; rug[a] = rr
    a, u, v = loc('sangle'); g[a] = .42 + np.sin(u * 700) * .03 - trait(np.minimum(v, 1 - v) - .14, .03) * .08; H[a] = np.sin(u * 700) * .5; rug[a] = .82
    a, u, v = loc('parapluie'); r = np.hypot(u - .5, v - .5); an = np.arctan2(v - .5, u - .5); ny = np.abs(np.sin(an * 4)); g[a] = .5 + bruit(*u.shape, 5, 5, 3, 35) * .05 - np.exp(-(ny * r / .012) ** 2) * .13; H[a] = -np.exp(-(ny * r / .012) ** 2) * 3; rug[a] = .55
    a, u, v = loc('noir'); mas[a] = 0; tei[a] = (.045, .045, .05); rug[a] = .42
    a, u, v = loc('telephone'); mas[a] = 0; t = np.zeros(u.shape + (3,), np.float32); t[:] = (.05, .05, .055); e = (u > .06) & (u < .94) & (v > .03) & (v < .97); deg = v[..., None]; t[e] = ((np.array([.18, .26, .38]) * (1 - deg) + np.array([.42, .36, .40]) * deg) * (.85 + .15 * (np.sin(v * 40)[..., None] > .6)))[e]; tei[a] = t; rug[a] = .12
    a, u, v = loc('tablier'); mas[a] = 0; b = bruit(*u.shape, 9, 4, 3, 36); tei[a] = np.clip(.055 + b[..., None] * .012, 0, 1) * np.array([1, .98, .97]); H[a] = b * 4 + np.sin(u * 1300) * .2; d = np.maximum(np.abs(u - .5) - .16, np.abs(v - .30) - .10); te = tei[a]; te *= (1 - trait(d, .008) * .5)[..., None]; tei[a] = te; rug[a] = .88
    sauve('acc', g, mas, flou(H, 1.0), rug, .9, tei)

if __name__ == '__main__':
    os.makedirs(F, exist_ok=True); quoi = sys.argv[1:] or ['laine', 'doudoune', 'parka', 'accessoires']
    for q in quoi: globals()[q]()
