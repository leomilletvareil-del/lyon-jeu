"""Feuilles d'images des boutiques : imprimés, découpes en fer forgé, végétal, étalages, rideau métallique, cannage. Tout est inventé (textes, affiches, tags).
   python3 tools/boutiques/decors.py   -> public/assets/boutiques/decors.pk   (images 1024 x 1024 + table des rectangles)"""
import os, sys, json, math, random, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); from paquet import ecrit
F, SRC, N = '/home/claude/raw/eq_boutiques/polices/', '/home/claude/raw/eq_boutiques/decors/', 1024
ft = lambda n, t: ImageFont.truetype(F + n + '.ttf', int(t)); hx = lambda h: tuple(int(h[k:k + 2], 16) for k in (0, 2, 4)); G = np.random.default_rng(5)
def bruit(w, h, s): b = cv2.GaussianBlur(G.standard_normal((h, w)).astype(np.float32), (0, 0), s); return b / b.std()
class Feuille:
    """rangement simple par étagères"""
    def __init__(s, c, alpha=False): s.c = c; s.a = np.zeros((N, N, 4), np.uint8); s.a[..., 3] = 0 if alpha else 255; s.x = s.y = 2; s.h = 0; s.L = []
    def met(s, nom, im): s.L.append((nom, np.array(im.convert('RGBA')) if isinstance(im, Image.Image) else im))
    def fin(s):
        for nom, a in sorted(s.L, key=lambda t: -t[1].shape[0]): s.pose(nom, a)
        return s
    def pose(s, nom, a):
        h, w = a.shape[:2]
        if s.x + w + 2 > N: s.x = 2; s.y += s.h + 4; s.h = 0
        assert s.y + h + 2 <= N, nom; s.a[s.y:s.y + h, s.x:s.x + w] = a; b = cv2.copyMakeBorder(a, 2, 2, 2, 2, cv2.BORDER_REPLICATE); s.a[s.y - 2:s.y + h + 2, s.x - 2:s.x + w + 2] = b
        RECT[nom] = dict(c=s.c, u0=round((s.x + .5) / N, 5), v0=round((s.y + .5) / N, 5), u1=round((s.x + w - .5) / N, 5), v1=round((s.y + h - .5) / N, 5)); s.x += w + 4; s.h = max(s.h, h)
RECT = {}; AILLEURS = {}
def use(im, f=.05): a = np.array(im.convert('RGB')).astype(np.float32); h, w = a.shape[:2]; a *= (1 + f * bruit(w, h, 14) + f * .5 * bruit(w, h, 1.2))[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def ardoise(L, w=236, h=356, cadre='6E4A2C'):
    im = Image.new('RGB', (w, h), hx(cadre)); a = np.full((h - 24, w - 24, 3), 34, np.float32); a *= (1 + .10 * bruit(w - 24, h - 24, 22))[..., None]; a += np.maximum(0, bruit(w - 24, h - 24, 9) * bruit(w - 24, h - 24, 30))[..., None] * 5; im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (12, 12)); d = ImageDraw.Draw(im); y = 22
    for t, s, c in L:
        c = {'b': (238, 236, 228), 'j': (240, 208, 110), 'r': (232, 140, 120), 'v': (170, 210, 150)}[c]
        if '|' in t: p, q = t.split('|'); d.text((22, y), p, font=ft('ardoise', s), fill=c); d.text((w - 22, y), q, font=ft('ardoise', s), fill=c, anchor='ra')
        else: d.text((w / 2, y), t, font=ft('craie', s * 1.15), fill=c, anchor='ma')
        y += s * 1.32
    return use(im, .03)
def affiche(k, w=168, h=236):
    P = [('E8432F', 'F6E7CC', ['VOGUE', 'DES', 'MARRONS'], 'Croix-Rousse · octobre'), ('1F3A5C', 'F2C94C', ['NUITS', 'BLEUES'], 'quais de Saône · juin'), ('F2C230', '1C1D22', ['BAL', 'POPULAIRE'], 'place Sathonay'), ('2F6E5A', 'F4EEE0', ['MARCHÉ', 'DES', 'CRÉATEURS'], 'chaque dimanche'), ('F4EEE0', 'B8281E', ['GUIGNOL', 'revient !'], 'castelet du parc'), ('4A2E5E', 'F2A65A', ['CONCERT', 'SOUS LES', 'TRABOULES'], 'entrée libre')][k]
    im = Image.new('RGB', (w, h), hx(P[0])); d = ImageDraw.Draw(im); g = random.Random(k); e = hx(P[1])
    for _ in range(6): x, y, r = g.randint(0, w), g.randint(0, h), g.randint(14, 56); d.ellipse((x - r, y - r, x + r, y + r), outline=tuple(int(a * .7 + b * .3) for a, b in zip(hx(P[0]), e)), width=g.randint(2, 9))
    y = 30
    for t in P[2]: s = min(46, (w - 24) / max(1, ft('etroit', 40).getlength(t)) * 40); d.text((w / 2, y), t, font=ft(['etroit', 'gras', 'titre'][k % 3], s * .92), fill=e, anchor='ma'); y += s * 1.15
    d.text((w / 2, h - 34), P[3], font=ft('baton', 11), fill=e, anchor='ma'); a = np.array(use(im, .05)).astype(np.float32); pl = np.maximum(0, 1 - np.abs(np.arange(h) - h * .5) / 2)[:, None, None] * 22; return Image.fromarray(np.clip(a + pl, 0, 255).astype(np.uint8))
def imprimes():
    f = Feuille(0); j = [[('Bouchon', 30, 'j'), ('Menu du jour|24 €', 19, 'b'), ('— entrées —', 17, 'r'), ('Salade lyonnaise|9', 17, 'b'), ('Œuf en meurette|10', 17, 'b'), ('Gâteau de foies|9', 17, 'b'), ('— plats —', 17, 'r'), ('Quenelle, sauce Nantua|18', 16, 'b'), ('Tablier de sapeur|17', 16, 'b'), ('Andouillette|17', 16, 'b'), ('— desserts —', 17, 'r'), ('Tarte aux pralines|8', 16, 'b')],
        [('Aujourd’hui', 30, 'j'), ('Velouté de courge|8', 18, 'b'), ('Saucisson brioché|11', 18, 'b'), ('Poulet aux morilles|19', 18, 'b'), ('Pavé de sandre|21', 18, 'b'), ('Gratin de cardons|14', 18, 'b'), ('Cervelle de canut|7', 18, 'v'), ('Île flottante|7', 18, 'b'), ('Pot de Côtes|12', 18, 'r')],
        [('À toute heure', 28, 'j'), ('Café|2', 20, 'b'), ('Crème|3,20', 20, 'b'), ('Chocolat chaud|4,50', 20, 'b'), ('Tartine beurre|3', 20, 'b'), ('Croque-monsieur|9', 20, 'b'), ('Demi pression|3,80', 20, 'b'), ('Verre de Mâcon|4,50', 20, 'r')],
        [('Formule midi', 28, 'j'), ('Plat + dessert|17', 20, 'b'), ('Entrée + plat|18', 20, 'b'), ('Les trois|22', 20, 'b'), ('le vin est en plus,', 17, 'v'), ('la bonne humeur non', 17, 'v')]]
    for k, L in enumerate(j): f.met(f'ardoise{k + 1}', ardoise(L, cadre=['6E4A2C', '2A2A2C', '8A6A44', '3A4A3E'][k]))
    for k in range(6): f.met(f'aff{k + 1}', affiche(k))
    im = Image.new('RGB', (300, 188), (246, 244, 236)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 300, 40), fill=(184, 40, 30)); d.text((150, 20), 'LOCAL COMMERCIAL', font=ft('etroit', 24), fill=(255, 255, 255), anchor='mm'); d.text((150, 88), 'À LOUER', font=ft('etroit', 58), fill=(184, 40, 30), anchor='mm'); d.text((150, 146), 'surface 60 m² · bon état · cave', font=ft('baton', 15), fill=(40, 40, 44), anchor='mm'); f.met('louer', use(im, .02))
    for k, L in enumerate(([('Horaires', 1), ('lun. fermé', 0), ('mar. – ven.', 0), ('9 h 30 – 19 h', 0), ('samedi', 0), ('10 h – 19 h', 0)], [('Ouvert', 1), ('du lundi', 0), ('au samedi', 0), ('10 h – 12 h 30', 0), ('14 h – 19 h', 0)])):
        im = Image.new('RGB', (110, 146), [(250, 249, 244), (28, 29, 32)][k]); d = ImageDraw.Draw(im); y = 12; e = [(30, 32, 36), (236, 232, 220)][k]
        for t, g in L: d.text((55, y), t, font=ft('titre' if g else 'baton', 18 if g else 11), fill=e, anchor='ma'); y += 30 if g else 19
        f.met(f'horaires{k + 1}', im)
    im = Image.new('RGB', (150, 212), (62, 44, 30)); d = ImageDraw.Draw(im); d.rectangle((9, 9, 141, 203), fill=(248, 244, 232)); d.text((75, 18), 'La carte', font=ft('plume', 22), fill=(110, 30, 34), anchor='ma')
    for i in range(13): d.line((20, 56 + i * 11, 20 + [70, 84, 60, 92][i % 4], 56 + i * 11), fill=(90, 86, 80), width=2); d.line((118, 56 + i * 11, 130, 56 + i * 11), fill=(90, 86, 80), width=2)
    f.met('carte', im); im = Image.new('RGB', (150, 150), (244, 244, 242)); d = ImageDraw.Draw(im); d.ellipse((12, 12, 138, 138), fill=(196, 32, 30)); d.ellipse((30, 30, 120, 120), fill=(28, 62, 140)); d.line((42, 42, 108, 108), fill=(196, 32, 30), width=15); f.met('stationnement', use(im, .04))
    g = random.Random(3); im = Image.new('RGB', (384, 256), (52, 50, 48)); d = ImageDraw.Draw(im); pal = ['C8372D', 'E0A526', '2B6CA3', '3E8E5A', 'E9E4D8', 'D9632E', '7A3E86', '1F2A44', 'F0B7C0']; T = ['LE GONE', 'Presqu’île', 'JARDINS', 'Canuts', 'SAVEURS', 'Vélo', 'MODE', 'Pierre', 'RIVES', 'Maison', 'Trajet', 'Ciné']   # magazines inventés
    for r in range(3):
        for k in range(8): x, y = 4 + k * 47, 4 + r * 84; c = hx(g.choice(pal)); d.rectangle((x, y, x + 43, y + 76), fill=c); d.ellipse((x + 8, y + 26, x + 36, y + 62), fill=tuple(int(v * .6 + 60) for v in hx(g.choice(pal)))); d.text((x + 21, y + 4), g.choice(T), font=ft('etroit', 12), fill=(255, 255, 255) if sum(c) < 480 else (20, 20, 24), anchor='ma')
    AILLEURS['presse'] = use(im, .03); im = Image.new('RGB', (256, 256), (232, 230, 224)); d = ImageDraw.Draw(im)
    for r in range(4):
        for k in range(6): x, y = 5 + k * 42, 6 + r * 63; d.rectangle((x, y, x + 36, y + 54), fill=(120 + g.randint(0, 60), 160 + g.randint(0, 40), 190 + g.randint(0, 40))); d.rectangle((x, y + 30, x + 36, y + 54), fill=hx(g.choice(['D8B98A', 'B86A4A', '5C6F4A', '8A7A66']))); [d.rectangle((x + 3 + q * 8, y + 18 + g.randint(0, 9), x + 9 + q * 8, y + 44), fill=hx(g.choice(['E9D7B0', 'D9A06A', 'C98A6A']))) for q in range(4)]
    AILLEURS['cartes'] = use(im, .02); return f.fin()
def decoupes():
    """fer forgé et tags : blanc sur transparent (la teinte vient du sommet)"""
    f = Feuille(1, True); K = 4
    def dessin(w, h, fn): im = Image.new('L', (w * K, h * K), 0); fn(ImageDraw.Draw(im), w * K, h * K); a = np.array(im.resize((w, h), Image.LANCZOS)); return np.dstack([np.full((h, w, 3), 255, np.uint8), a])
    def volute(d, x, y, r, s=1, t=0, e=12, tours=1.6):
        P = []; n = 60
        for i in range(n): a = t + s * i / n * tours * 6.283; q = r * (1 - i / n * .86); P.append((x + q * math.cos(a), y + q * math.sin(a)))
        d.line(P, fill=255, width=e, joint='curve'); q = P[-1]; d.ellipse((q[0] - e * .8, q[1] - e * .8, q[0] + e * .8, q[1] + e * .8), fill=255)
    def imposte(d, w, h):
        e = 13; d.rectangle((0, 0, w, h), outline=255, width=e); d.line((0, h * .82, w, h * .82), fill=255, width=e)
        for k in range(9): x = w * (k + .5) / 9; d.line((x, h * .82, x, h), fill=255, width=e - 3)
        for s in (-1, 1): volute(d, w / 2 + s * w * .13, h * .42, h * .26, s, math.pi * (.5 - .5 * s) + math.pi, e); volute(d, w / 2 + s * w * .36, h * .44, h * .24, -s, math.pi * (.5 + .5 * s) + math.pi, e); d.line((w / 2 + s * w * .245, 0, w / 2 + s * w * .245, h * .82), fill=255, width=e)
        d.ellipse((w / 2 - h * .1, h * .3, w / 2 + h * .1, h * .5), outline=255, width=e); d.line((w / 2, 0, w / 2, h * .82), fill=255, width=e - 3)
    def arc(d, w, h):
        e = 13; c = (w / 2, h); 
        for q in (.98, .62, .24): d.arc((c[0] - w / 2 * q, h - h * q, c[0] + w / 2 * q, h + h * q), 180, 360, fill=255, width=e)
        for k in range(1, 12): a = math.pi * k / 12; d.line((c[0] - w / 2 * .24 * math.cos(a), h - h * .24 * math.sin(a), c[0] - w / 2 * .98 * math.cos(a), h - h * .98 * math.sin(a)), fill=255, width=e - 3)
        for k in range(12): a = math.pi * (k + .5) / 12; r = .8; x, y = c[0] - w / 2 * r * math.cos(a), h - h * r * math.sin(a); d.ellipse((x - 26, y - 26, x + 26, y + 26), outline=255, width=e - 4)
        d.line((0, h - 7, w, h - 7), fill=255, width=e)
    def v1(d, w, h):
        e = 14; d.rectangle((0, 0, w, h), outline=255, width=e)
        for k in range(1, 5): x = w * k / 5; d.line((x, 0, x, h), fill=255, width=e)
        for y in (.18, .82): d.line((0, h * y, w, h * y), fill=255, width=e)
        for s in (-1, 1):
            for y in (.38, .62): volute(d, w / 2 + s * w * .2, h * y, w * .17, s * (1 if y < .5 else -1), math.pi / 2, e - 2)
        [d.ellipse((w * (k + .5) / 5 - 26, h * y - 26, w * (k + .5) / 5 + 26, h * y + 26), outline=255, width=e - 3) for k in range(5) for y in (.09, .91)]
    def v2(d, w, h):
        e = 14; d.rectangle((0, 0, w, h), outline=255, width=e); n = 5
        for i in range(-8, 9): d.line((w * i / 4, 0, w * i / 4 + w, h * .72), fill=255, width=e - 4); d.line((w * i / 4 + w, 0, w * i / 4, h * .72), fill=255, width=e - 4)
        d.rectangle((0, h * .72, w, h), fill=0); d.rectangle((0, h * .72, w, h), outline=255, width=e); volute(d, w * .3, h * .86, w * .15, 1, 0, e - 2); volute(d, w * .7, h * .86, w * .15, -1, math.pi, e - 2); d.rectangle((0, 0, w, h), outline=255, width=e)
    f.met('fer_imp', dessin(420, 170, imposte)); f.met('fer_arc', dessin(480, 240, arc)); f.met('fer_v1', dessin(220, 440, v1)); f.met('fer_v2', dessin(220, 440, v2)); g = random.Random(11); T = ['Zolo', 'KESO', 'nuit', 'Brume']
    for k, t in enumerate(T):   # signatures inventées, sans message
        im = Image.new('L', (900, 560), 0); d = ImageDraw.Draw(im); d.text((450, 260), t, font=ft(['plume', 'craie', 'craie', 'plume'][k], 300 if len(t) < 5 else 230), fill=255, anchor='mm'); d.line([(120 + q * 66, 440 + 26 * math.sin(q * 1.1 + k)) for q in range(11)], fill=255, width=20, joint='curve'); im = im.rotate(g.uniform(-9, 9), resample=Image.BICUBIC); a = np.array(im.resize((225, 140), Image.LANCZOS)).astype(np.float32) * np.clip(.82 + .16 * bruit(225, 140, 6), .3, 1); c = [(24, 26, 30), (32, 52, 92), (120, 28, 34), (232, 232, 228)][k]; f.met(f'tag{k + 1}', np.dstack([np.full((140, 225, 3), c, np.uint8), np.clip(a, 0, 255).astype(np.uint8)]))
    return f.fin()
def saigne(a, n=12):
    """étale la couleur sous le transparent pour éviter les liserés"""
    c = a[..., :3].astype(np.float32); m = (a[..., 3:] > 20).astype(np.float32); p = c * m; q = m
    for s in (2, 5, 12, 40): b, w = cv2.GaussianBlur(p, (0, 0), s), cv2.GaussianBlur(q, (0, 0), s); w = w[..., None] if w.ndim == 2 else w; c = np.where(m > 0, c, np.where(w > 1e-3, b / np.maximum(w, 1e-3), c)); p = c * np.maximum(m, (w > 1e-3)); q = np.maximum(m, (w > 1e-3)).astype(np.float32); m = q
    return np.dstack([np.clip(c, 0, 255).astype(np.uint8), a[..., 3]])
def lit(n): a = cv2.imread(f'{SRC}{n}.png', -1); return cv2.cvtColor(a, cv2.COLOR_BGRA2RGBA if a.shape[2] == 4 else cv2.COLOR_BGR2RGBA)
def vegetal():
    f = Feuille(2, True)
    for n in ('buis', 'olivier', 'laurier'): f.met(n, saigne(lit(n)))
    for k in range(6): f.met(f'bouquet{k}', saigne(lit(f'bouquet{k}')))
    return f.fin()
def dessus():
    f = Feuille(3); H = json.load(open(SRC + 'hauteurs.json')); L = list(H)
    for n in L: a = cv2.resize(lit('cag_' + n), (250, 164), interpolation=cv2.INTER_AREA); a[..., 3] = 255; f.met('cag_' + n, a)
    for k in range(2): a = lit(f'bac{k}'); a[..., 3] = 255; f.met(f'bac{k}', a)
    for n, i in AILLEURS.items(): f.met(n, i)
    return f.fin(), H
def rideau():
    """lames de rideau métallique : 1 m, 12 lames"""
    y = np.arange(N) / N * 12 % 1; p = .74 + .30 * np.sin(y * math.pi) ** .6 - .42 * np.exp(-((y - .03) / .05) ** 2) - .25 * np.exp(-((y - .97) / .04) ** 2); a = np.repeat(p[:, None], N, 1).astype(np.float32); s = cv2.blur(cv2.copyMakeBorder(bruit(N, N, 3), 200, 200, 0, 0, cv2.BORDER_WRAP), (1, 301))[200:-200]; s /= s.std(); a *= 1 + .035 * s + .03 * bruit(N, N, 40); g = np.clip(a * 235, 0, 255).astype(np.uint8); return np.dstack([g, g, g, np.full_like(g, 255)])
def cannage():
    """tressage de bistrot : fond clair, fils teintés par le sommet ; 1 image = 12 cm"""
    n = 16; c = N // n; im = np.zeros((N, N, 3), np.float32)
    for i in range(n):
        for j in range(n): h = (i + j) % 2; t = np.linspace(0, math.pi, c); b = np.sin(t)[None] ** .5 * (np.sin(t)[:, None] ** .16) if h else np.sin(t)[:, None] ** .5 * (np.sin(t)[None] ** .16); im[i * c:(i + 1) * c, j * c:(j + 1) * c] = (np.array([238, 226, 198]) if (i // 2 + j // 2) % 2 else np.array([150, 150, 150]))[None, None] * (.35 + .65 * b[..., None])
    return np.dstack([np.clip(im, 0, 255).astype(np.uint8), np.full((N, N), 255, np.uint8)])
if __name__ == '__main__':
    A = [imprimes(), decoupes(), vegetal()]; d, H = dessus(); A.append(d); L = [f.a for f in A] + [rideau(), cannage()]; o = {}; alpha = [0, 1, 1, 0, 0, 0]
    web = lambda im, q: cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
    for k, a in enumerate(L):
        o[f'd{k}'] = (web(a[..., 2::-1], 82), 'webp'); cv2.imwrite(f'/tmp/bq_d{k}.png', cv2.cvtColor(a, cv2.COLOR_RGBA2BGRA))
        if alpha[k]: o[f'a{k}'] = (web(np.dstack([a[..., 3]] * 3), 88), 'webp')   # transparence à part : la couleur reste saine sous les bords
    print({k: len(v[0]) // 1000 for k, v in o.items()}, 'ko'); ecrit(RAC + '/public/assets/boutiques/decors.pk', dict(meta=(dict(n=len(L), rect=RECT, hauteurs=H, rideau=4, cannage=5), 'json.gz'), **o)); print(os.path.getsize(RAC + '/public/assets/boutiques/decors.pk') // 1000, 'ko')
