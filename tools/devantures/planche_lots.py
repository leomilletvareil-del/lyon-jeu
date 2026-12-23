"""Planche de contrôle d'une rue : lots d'avant, lots d'après, position d'OpenStreetMap, seuils et numéros.
  python3 tools/devantures/planche_lots.py I,J sortie.png "Rue Mercière" ["Rue Tupin" …] [--avant dossier]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corrige_tuiles import *
from PIL import Image, ImageDraw, ImageFont
PO = lambda t, g=0: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans' + ('-Bold' if g else '') + '.ttf', t)
COUL = dict(boutique=(120, 170, 230), porte=(120, 80, 50), cochere=(120, 80, 50), fenetre=(225, 225, 215), garage=(170, 170, 170), mur=(200, 190, 170))
def main():
    a = sys.argv[1:]; I, J = map(int, a[0].split(',')); av = a[a.index('--avant') + 1] if '--avant' in a else EQ + 'avant'; rues = [r for r in a[2:] if r not in ('--avant', av)]; p = f'{av}/s_{I}_{J}.pk'; p = p if os.path.exists(p) else f'{tu.FAC}s_{I}_{J}.pk'
    T, *_ = tu.lit(p); A = {f"{im['id']}/{k}": (fa, im) for t in T.values() for im in t['im'] for k, fa in enumerate(im['f']) if fa.get('rd')}; import copy; T2 = copy.deepcopy(T); b_, _, abs_ = corrige(T2, I, J); N = {f"{im['id']}/{k}": fa for t in T2.values() for im in t['im'] for k, fa in enumerate(im['f']) if fa.get('rd')}; X = registre(); aff = affectation(I, J)['facades']; print(dict(b_), len(abs_))
    Z, F = prepare_zone(I, J); lig = []; K = 26; W = 1900
    for c in chaines(F):
        g = [F[i] for i in c if F[i]['rue'] in rues and f"{F[i]['b']}/{F[i]['k']}" in A]
        if g: lig.append(g)
    im = Image.new('RGB', (W, 60 + 175 * 60), (40, 40, 44)); d = ImageDraw.Draw(im); y, x = 8, 8
    for g in lig:
        x = 8
        for f in g:
            cle = f"{f['b']}/{f['k']}"; w = f['L'] * K
            if x + w > W - 8: x = 8; y += 172
            fa, bat = A[cle]; d.text((x, y), f"{(bat['adr'] or '')[:max(6, int(w / 6.5))]}", font=PO(10), fill=(255, 220, 120)); d.text((x, y + 11), f"{'invisible' if fa['rd'].get('dev') else 'vu'} {cle.split('/')[0][-5:]}", font=PO(8), fill=(170, 170, 170))
            for r, L in ((0, fa['rd']['lots']), (1, N[cle]['rd']['lots'])):
                y0 = y + 24 + r * 52; d.rectangle([x, y0, x + w, y0 + 46], fill=(205, 195, 175))
                for l in L:
                    q = COUL.get(l['t'], (90, 90, 90)); q = (110, 200, 130) if l.get('nom') else (235, 120, 110) if l.get('vide') or l.get('cat') == 'vacant' else q; d.rectangle([x + l['u0'] * K, y0 + 3, x + l['u1'] * K, y0 + 46], fill=q, outline=(20, 20, 20))
                    t = l.get('nom') or l.get('num') or ''; n = max(3, int((l['u1'] - l['u0']) * K / 5.6)); [d.text((x + l['u0'] * K + 2, y0 + 5 + 10 * i), t[i * n:(i + 1) * n], font=PO(9), fill=(0, 0, 0)) for i in range(4)]
            for u, w_, _ in f['seuils']: d.rectangle([x + (u - w_ / 2) * K, y + 128, x + (u + w_ / 2) * K, y + 131], fill=(255, 255, 255))
            for u, n in f['nums']: d.text((x + u * K - 6, y + 133), n, font=PO(9, 1), fill=(120, 220, 255))
            for i, o in enumerate(aff.get(cle, [])):
                u = o.get('uo', o['u']); d.line([x + u * K, y + 126, x + u * K, y + 134], fill=(255, 90, 90), width=2); d.text((x + u * K - 10, y + 143 + 9 * (i % 3)), ('' if o['rang'] < 3 else '(') + str(X[o['id']].get('nom') or X[o['id']]['cat'])[:16], font=PO(8), fill=(255, 170, 170) if o['rang'] < 3 else (150, 150, 150))
            d.line([x, y + 22, x, y + 140], fill=(255, 220, 120)); x += w + 3
        y += 176
        if y > im.height - 180: break
    im.crop((0, 0, W, min(im.height, y + 10))).save(a[1])
main()
