"""Atlas des panneaux routiers et affiches (1024 x 1024) et des plaques de rue (2048 x 4096) -> public/assets/rues/panneaux.webp, plaques.webp ; ajoute 'noms' à panneaux.json"""
import json, sys, os, re, numpy as np
from PIL import Image, ImageDraw, ImageFont
from commun import *
import paquet
D = '/usr/share/fonts/truetype/'; GR = lambda t: ImageFont.truetype(D + 'dejavu/DejaVuSansCondensed-Bold.ttf', t)
S = 4; C = 160
def cell(f):
    im = Image.new('RGBA', (C * S, C * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); f(d, lambda *v: [q * S for q in v], im); return im.resize((C, C), Image.LANCZOS)
R, B, W, N = (188, 22, 32, 255), (22, 70, 150, 255), (244, 244, 240, 255), (18, 18, 20, 255)
def disque(fond, bord=None, e=16):
    def f(d, k, im): d.ellipse(k(4, 4, 156, 156), fill=bord or fond); d.ellipse(k(4 + e, 4 + e, 156 - e, 156 - e), fill=fond)
    return f
def txt(d, k, t, y, taille, c=N, fo=GR): b = fo(int(taille * S)); w = d.textbbox((0, 0), t, font=b); d.text((80 * S - (w[2] + w[0]) / 2, y * S - (w[3] + w[1]) / 2), t, font=b, fill=c)
P = {}
def stop(d, k, im): a = [(80 + 78 * np.cos(np.pi / 8 + i * np.pi / 4), 80 + 78 * np.sin(np.pi / 8 + i * np.pi / 4)) for i in range(8)]; d.polygon([(x * S, y * S) for x, y in a], fill=W); a = [(80 + 71 * np.cos(np.pi / 8 + i * np.pi / 4), 80 + 71 * np.sin(np.pi / 8 + i * np.pi / 4)) for i in range(8)]; d.polygon([(x * S, y * S) for x, y in a], fill=R); txt(d, k, 'STOP', 80, 50, W)
def cedez(d, k, im): d.polygon(k(4, 14, 156, 14, 80, 150), fill=R); d.polygon(k(30, 30, 130, 30, 80, 119), fill=W)
def interdit(d, k, im): disque(R)(d, k, im); d.rectangle(k(30, 66, 130, 94), fill=W)
def unique(d, k, im): d.rounded_rectangle(k(6, 6, 154, 154), 10 * S, fill=B); d.polygon(k(80, 22, 118, 66, 94, 66, 94, 138, 66, 138, 66, 66, 42, 66), fill=W)
def zone30(d, k, im): d.rounded_rectangle(k(14, 4, 146, 156), 8 * S, fill=W, outline=N, width=2 * S); txt(d, k, 'ZONE', 28, 34); d.ellipse(k(32, 50, 128, 146), fill=R); d.ellipse(k(43, 61, 117, 135), fill=W); txt(d, k, '30', 98, 50)
def zone20(d, k, im): d.rounded_rectangle(k(14, 4, 146, 156), 8 * S, fill=B); d.ellipse(k(46, 20, 58, 32), fill=W); d.line(k(52, 34, 51, 62), fill=W, width=10 * S); d.line(k(51, 60, 42, 84), fill=W, width=6 * S); d.line(k(51, 60, 60, 84), fill=W, width=6 * S); d.ellipse(k(74, 34, 84, 44), fill=W); d.line(k(79, 46, 79, 66), fill=W, width=9 * S); d.line(k(79, 64, 73, 84), fill=W, width=5 * S); d.line(k(79, 64, 86, 84), fill=W, width=5 * S); d.polygon(k(98, 84, 98, 60, 118, 46, 138, 60, 138, 84), fill=W); d.rounded_rectangle(k(30, 100, 84, 126), 6 * S, fill=W); d.polygon(k(40, 101, 47, 90, 68, 90, 76, 101), fill=W); d.ellipse(k(36, 120, 48, 132), fill=W); d.ellipse(k(66, 120, 78, 132), fill=W); d.ellipse(k(96, 96, 140, 140), fill=R); d.ellipse(k(101, 101, 135, 135), fill=W); txt(d, k, '20', 118, 22)
def pietonne(d, k, im): d.rounded_rectangle(k(14, 4, 146, 156), 8 * S, fill=B); d.ellipse(k(58, 22, 76, 40), fill=W); d.line(k(67, 42, 66, 84), fill=W, width=16 * S); d.line(k(66, 80, 50, 126), fill=W, width=9 * S); d.line(k(66, 80, 82, 126), fill=W, width=9 * S); d.ellipse(k(94, 54, 108, 68), fill=W); d.line(k(101, 70, 101, 98), fill=W, width=12 * S); d.line(k(101, 96, 92, 126), fill=W, width=7 * S); d.line(k(101, 96, 111, 126), fill=W, width=7 * S)
def stationnement(d, k, im): disque(B, R, 14)(d, k, im); d.line(k(34, 34, 126, 126), fill=R, width=13 * S)
def pieton(d, k, im):
    d.rounded_rectangle(k(6, 6, 154, 154), 10 * S, fill=B); d.polygon(k(80, 18, 142, 136, 18, 136), fill=W); d.ellipse(k(74, 50, 88, 64), fill=N); d.line(k(80, 66, 78, 92), fill=N, width=11 * S); d.line(k(78, 90, 66, 116), fill=N, width=7 * S); d.line(k(78, 90, 92, 116), fill=N, width=7 * S); d.line(k(80, 70, 96, 86), fill=N, width=5 * S); d.line(k(79, 70, 64, 84), fill=N, width=5 * S)
    for x in range(36, 126, 16): d.rectangle(k(x, 121, x + 8, 131), fill=N)
def handicap(d, k, im): d.rounded_rectangle(k(6, 6, 154, 154), 10 * S, fill=B); d.ellipse(k(66, 24, 86, 44), fill=W); d.line(k(77, 48, 79, 88, 108, 88, 120, 122), fill=W, width=10 * S); d.arc(k(38, 66, 106, 134), 30, 270, fill=W, width=10 * S)
def livraison(d, k, im): disque(B, R, 14)(d, k, im); d.line(k(34, 34, 126, 126), fill=R, width=13 * S); d.line(k(126, 34, 34, 126), fill=R, width=13 * S)
def forme(f0):
    def f(d, k, im): f0(d, k, im); a = im.split()[3]; im.paste((128, 131, 133, 255), (0, 0) + im.size); im.putalpha(a)
    return f
L = [('stop', stop), ('cedez', cedez), ('interdit', interdit), ('unique', unique), ('zone30', zone30), ('zone20', zone20), ('pietonne', pietonne), ('stationnement', stationnement), ('pieton', pieton), ('handicap', handicap), ('livraison', livraison), ('dos_octogone', forme(stop)), ('dos_triangle', forme(cedez)), ('dos_disque', forme(interdit)), ('dos_carre', forme(unique))]
at = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); K = {}
for i, (n, f) in enumerate(L): x, y = 4 + (i % 6) * 168, 4 + (i // 6) * 168; at.paste(cell(f), (x, y)); K[n] = [x, y, C, C]
# affiches inventées, sans marque
rng = np.random.default_rng(3); F2 = lambda t: ImageFont.truetype(D + 'dejavu/DejaVuSerif-Bold.ttf', t)
def affiche(i):
    w, h = 240, 350; im = Image.new('RGB', (w * 2, h * 2)); d = ImageDraw.Draw(im); pal = [('#17324d', '#e9b949', '#d95d39', '#f2efe6'), ('#7a1f2b', '#f0dcc0', '#e39a3b', '#2a2526'), ('#20493c', '#e8e2cf', '#c65b3c', '#f3c969'), ('#efe7d8', '#23395b', '#b8412c', '#23395b')][i]
    d.rectangle([0, 0, w * 2, h * 2], fill=pal[0])
    if i == 0:
        for k in range(9): r = 60 + k * 34; d.arc([240 - r, 420 - r, 240 + r, 420 + r], 180, 360, fill=pal[1 + k % 2], width=17)
        d.rectangle([0, 430, 480, 700], fill=pal[3]); t = ['NUITS', 'AU FIL', "DE L'EAU"]; y0 = 455; c = pal[0]
    elif i == 1:
        for k in range(26): x, y, r = rng.integers(0, 480), rng.integers(0, 380), rng.integers(12, 60); d.ellipse([x - r, y - r, x + r, y + r], fill=pal[1 + k % 2])
        t = ['MARCHÉ', 'DES QUAIS', 'le dimanche']; y0 = 440; c = pal[1]
    elif i == 2:
        for k in range(7): d.polygon([(k * 80 - 60, 420), (k * 80 + 20, 90 + 40 * (k % 3)), (k * 80 + 100, 420)], fill=pal[1 + k % 3])
        t = ['JARDINS', 'OUVERTS', 'entrée libre']; y0 = 460; c = pal[1]
    else:
        for k in range(12): d.rectangle([40 + k * 34, 380 - rng.integers(60, 320), 62 + k * 34, 380], fill=pal[1 + k % 2])
        t = ['LYON', 'LA VILLE', 'EN MARCHANT']; y0 = 430; c = pal[1]
    for k, q in enumerate(t): f = F2([74, 62, 46][k]); b = d.textbbox((0, 0), q, font=f); s = min(1, 430 / (b[2] - b[0])); f = F2(int([74, 62, 46][k] * s)); b = d.textbbox((0, 0), q, font=f); d.text((240 - (b[2] + b[0]) / 2, y0 + k * 78), q, font=f, fill=c)
    return im.resize((w, h), Image.LANCZOS)
for i in range(4): at.paste(affiche(i), (4 + i * 250, 660)); K[f'affiche{i}'] = [4 + i * 250, 660, 240, 350]
a = np.array(at); al = a[:, :, 3:] / 255.; import cv2
c = a[:, :, :3].astype(np.float32); w = (a[:, :, 3] > 200).astype(np.float32); s = cv2.GaussianBlur(c * w[:, :, None], (0, 0), 5) / np.maximum(cv2.GaussianBlur(w, (0, 0), 5), 1e-3)[:, :, None]; a[:, :, :3] = np.where(w[:, :, None] > 0, c, np.clip(s, 0, 255)); Image.fromarray(a, 'RGBA').save(RAC + '/public/assets/rues/panneaux.webp', quality=88, method=6, exact=True)
# ---------- plaques bleues ----------
d = paquet.lit(RAC + '/public/ville/sol/mobilier.pk'); noms = sorted({q[0] for q in d['plaques'] if q[1] < 490 and 'arking' not in q[0]}); W_, H_ = 170, 108; NC = 12; NL = 37; print(len(noms), 'noms, places', NC * NL)
pl = Image.new('RGB', (2048, 4096), (24, 52, 120)); T = {}; FP = lambda t: ImageFont.truetype(D + 'dejavu/DejaVuSansCondensed-Bold.ttf', t)
def lignes_nom(n):
    m = re.match(r"(?i)^(petite rue|grande rue|rue|avenue|place|quai|montée|boulevard|cours|passage|impasse|chemin|square|allée|esplanade|promenade|galerie|traverse|cour|berge|rond-point|côte|parvis|jardin)\s+(de la |de l'|des |du |de |d')?(.*)$", n)
    if not m or not m.group(3): return [n]
    a = (m.group(1) + ' ' + (m.group(2) or '')).strip(); b = m.group(3)
    if len(b) > 17 and ' ' in b: q = b.split(' '); k = min(range(1, len(q)), key=lambda i: abs(len(' '.join(q[:i])) - len(' '.join(q[i:])))); return [a, ' '.join(q[:k]), ' '.join(q[k:])]
    return [a, b]
for i, n in enumerate(noms[:NC * NL]):
    im = Image.new('RGB', (W_ * 3, H_ * 3), (20, 46, 112)); g = ImageDraw.Draw(im); g.rectangle([9, 9, W_ * 3 - 10, H_ * 3 - 10], outline=(235, 236, 232), width=6); L_ = [q.upper() for q in lignes_nom(n)]; h = [0, 90, 74, 60][len(L_)]
    y0 = H_ * 1.5 - (len(L_) - 1) * h * .55
    for k, q in enumerate(L_):
        t = int(h * (.62 if k == 0 and len(L_) > 1 else .95)); b = g.textbbox((0, 0), q, font=FP(t)); s = min(1, (W_ * 3 - 56) / (b[2] - b[0])); f = FP(max(10, int(t * s))); b = g.textbbox((0, 0), q, font=f); g.text((W_ * 1.5 - (b[2] + b[0]) / 2, y0 + k * h * 1.1 - (b[3] + b[1]) / 2), q, font=f, fill=(238, 239, 235))
    x, y = (i % NC) * W_, (i // NC) * (H_ + 2); pl.paste(im.resize((W_, H_), Image.LANCZOS), (x, y)); T[n] = [x + 1, y + 1, W_ - 2, H_ - 2]
pl.save(RAC + '/public/assets/rues/plaques.webp', quality=80, method=6)
json.dump(dict(panneaux=K, plaques=T), open(RAC + '/public/assets/rues/panneaux.json', 'w'), ensure_ascii=False, separators=(',', ':'))
Image.alpha_composite(Image.new('RGBA', at.size, (90, 90, 90, 255)), at).convert('RGB').save('/tmp/pan.jpg'); pl.crop((0, 0, 1020, 660)).save('/tmp/pla.jpg'); print([(f, os.path.getsize(RAC + '/public/assets/rues/' + f) // 1024) for f in os.listdir(RAC + '/public/assets/rues')])
