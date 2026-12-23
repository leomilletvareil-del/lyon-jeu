"""Lettres des enseignes : polices libres (OFL, paquets npm @fontsource) transformées en un seul atlas de champs de distance.
   python3 tools/boutiques/polices.py   -> public/assets/boutiques/lettres.pk (atlas gris + mesures + crénage)
Unité : la hauteur d'une capitale H = 1. Atlas : une capitale fait CAP pixels, le champ porte à MARGE pixels de chaque côté du trait (0,5 = bord)."""
import io, os, sys, tarfile, json, unicodedata, numpy as np, cv2, uharfbuzz as hb
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); from paquet import ecrit
SRC = '/home/claude/raw/eq_boutiques/polices/'; CAP, MARGE, LARG, SUR = 44, 9, 4096, 6
POLICES = [('playfair-display', 700), ('cormorant-garamond', 700), ('cinzel', 600), ('josefin-sans', 600), ('montserrat', 600), ('oswald', 500), ('bebas-neue', 400), ('lobster', 400), ('pacifico', 400), ('dancing-script', 700), ('abril-fatface', 400), ('limelight', 400), ('raleway', 500), ('zilla-slab', 600), ('fredoka', 500), ('permanent-marker', 400), ('im-fell-english-sc', 400), ('playball', 400), ('caveat', 700), ('poiret-one', 400), ('alfa-slab-one', 400)]
CARS = ''.join(chr(c) for c in range(33, 127)) + 'ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŒàâäáãåçéèêëîïíôöóòøùûüúÿœñÑß’‘“”«»°€•·–—½'
def fichiers(nom, gr):
    out = []
    with tarfile.open(f'{SRC}fontsource-{nom}-5.3.1.tgz') as t:
        for s in ('latin', 'latin-ext'):
            p = f'package/files/{nom}-{s}-{gr}-normal.woff2'
            if p in t.getnames():
                f = TTFont(io.BytesIO(t.extractfile(p).read())); f.flavor = None; b = io.BytesIO(); f.save(b); out.append((f, b.getvalue()))
    return out
def champ(im):
    """distance signée (pixels de sortie) d'un dessin suréchantillonné SUR fois"""
    a = (im > 127).astype(np.uint8); d = cv2.distanceTransform(a, cv2.DIST_L2, cv2.DIST_MASK_PRECISE) - cv2.distanceTransform(1 - a, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    h, w = d.shape; d = d.reshape(h // SUR, SUR, w // SUR, SUR).mean((1, 3)) / SUR; return np.clip((d / MARGE * .5 + .5) * 255, 0, 255).round().astype(np.uint8)
def police(nom, gr):
    F = fichiers(nom, gr); u = F[0][0]['head'].unitsPerEm; cm = [f.getBestCmap() for f, _ in F]; gs = F[0][0].getGlyphSet()
    from fontTools.pens.boundsPen import BoundsPen
    b = BoundsPen(gs); gs[cm[0][ord('H')]].draw(b); cap = b.bounds[3]; em = CAP * SUR * u / cap; P = [ImageFont.truetype(io.BytesIO(d), em) for _, d in F]; G = {}
    for c in CARS:
        k = next((i for i, m in enumerate(cm) if ord(c) in m), None)
        if k is None: continue
        x0, y0, x1, y1 = P[k].getbbox(c, anchor='ls'); av = P[k].getlength(c)
        if x1 <= x0: continue
        M = MARGE * SUR; ax = int(np.floor(x0 / SUR)) * SUR - M; ay = int(np.floor(y0 / SUR)) * SUR - M; w = int(np.ceil((x1 + M - ax) / SUR)) * SUR; h = int(np.ceil((y1 + M - ay) / SUR)) * SUR
        im = Image.new('L', (w, h), 0); ImageDraw.Draw(im).text((-ax, -ay), c, font=P[k], fill=255, anchor='ls'); G[c] = (champ(np.array(im)), ax / SUR / CAP, -(ay + h) / SUR / CAP, av / SUR / CAP)
    f = hb.Font(hb.Face(F[0][1])); L = [c for c in CARS if c in G and ord(c) in cm[0] and (c.isalpha() or c in "'’.-&")]
    def av(s): q = hb.Buffer(); q.add_str(s); q.guess_segment_properties(); hb.shape(f, q, {'kern': True, 'liga': False, 'calt': False, 'clig': False}); return sum(p.x_advance for p in q.glyph_positions)
    s1 = {c: av(c) for c in L}; K = []
    for a in L:
        for b_ in L:
            d = (av(a + b_) - s1[a] - s1[b_]) / cap
            if abs(d) > .018: K.append([a + b_, round(d, 3)])
    esp = P[0].getlength(' ') / SUR / CAP; return G, K, esp
def fabrique():
    tout, metr = [], []
    for i, (n, g) in enumerate(POLICES):
        G, K, e = police(n, g); metr.append(dict(nom=n, esp=round(e, 3), g={}, k={k: v for k, v in K})); tout += [(i, c, *v) for c, v in G.items()]; print(n, len(G), 'signes', len(K), 'paires')
    tout.sort(key=lambda t: -t[2].shape[0]); x = y = 1; hl = 0; pos = []
    for t in tout:
        h, w = t[2].shape
        if x + w + 1 > LARG: x = 1; y += hl + 1; hl = 0
        pos.append((x, y)); x += w + 1; hl = max(hl, h)
    H = -(-(y + hl + 1) // 64) * 64; A = np.zeros((H, LARG), np.uint8)
    for (i, c, im, bx, by, av), (x, y) in zip(tout, pos): h, w = im.shape; A[y:y + h, x:x + w] = im; metr[i]['g'][c] = [x, y, w, h, round(bx, 3), round(by, 3), round(av, 3)]
    q = cv2.imencode('.webp', A, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tobytes(); os.makedirs(RAC + '/public/assets/boutiques', exist_ok=True)
    ecrit(RAC + '/public/assets/boutiques/lettres.pk', dict(meta=(dict(cap=CAP, marge=MARGE, w=LARG, h=H, polices=metr), 'json.gz'), atlas=(q, 'webp'))); cv2.imwrite('/tmp/bq_atlas.png', A); print(H, len(q) // 1000, 'ko', os.path.getsize(RAC + '/public/assets/boutiques/lettres.pk') // 1000, 'ko en tout')
if __name__ == '__main__': fabrique()
