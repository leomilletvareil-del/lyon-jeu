"""Contrôle à l'œil : des devantures livrées, tirées au hasard, avec le nom que leur donne le registre.
  python3 tools/devantures/tirage.py sortie.jpg [nombre] [graine] [I,J …]      (bleu : vitrage percé ; sous l'image : nom, part du nom lue sur l'enseigne, mois de la photo)"""
import sys, os, json, gzip, glob, re, random
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facades import EQ
def page(p):
    if p not in C: C[p] = np.array(Image.open(p).convert('RGBA'))
    return C[p]
C = {}
def coupe(d, I, J, fa, l, marge=.35):
    """la boutique l de la façade fa, telle que livrée -> image (r, v, b, a) ou None"""
    for q in fa.get('photo', []):
        if q['u0'] - .05 <= l['u0'] and l['u1'] <= q['u1'] + .05:
            z = page(f"{d}r_{I}_{J}_{q['p']}.webp"); k = q['l'] / (q['u1'] - q['u0']); a, b = max(q['x'], int(q['x'] + (l['u0'] - marge - q['u0']) * k)), min(q['x'] + q['l'], int(q['x'] + (l['u1'] + marge - q['u0']) * k)); return z[q['y']:q['y'] + q['h'], a:b], k
    return None
if __name__ == '__main__':
    a = sys.argv[1:]; S = [q for q in a if re.fullmatch(r'-?\d+,-?\d+', q)]; a = [q for q in a if q not in S]; n = int(a[1]) if len(a) > 1 else 24; random.seed(int(a[2]) if len(a) > 2 else 1); d = EQ + 'pages/'; T = []; tot = 0
    for p in glob.glob(d + 'h_*.json.gz'):
        I, J = re.match(r'.*h_(-?\d+)_(-?\d+)', p).groups()
        if S and f'{I},{J}' not in S: continue
        for b, L in json.load(gzip.open(p, 'rt'))['im'].items():
            for fa in L:
                for l in fa['lots']:
                    if l['t'] == 'boutique' and any(q['u0'] - .05 <= l['u0'] and l['u1'] <= q['u1'] + .05 for q in fa.get('photo', [])): T.append((I, J, b, fa, l))
    print(len(T), 'boutiques livrées en photo'); L = []
    for I, J, b, fa, l in random.sample(T, min(n, len(T))):
        z, k = coupe(d, I, J, fa, l); al = z[..., 3:].astype(np.float32) / 255; f = np.zeros_like(z[..., :3]); f[:] = (120, 150, 205); w = (z[..., :3] * al + f * (1 - al)).astype(np.uint8)[..., ::-1]; h = 250; w = cv2.resize(w, (max(40, min(470, int(w.shape[1] * h / w.shape[0]))), h), interpolation=cv2.INTER_AREA); c = np.full((h + 34, 474, 3), 25, np.uint8); c[:h, :w.shape[1]] = w; t1 = f"{(l.get('nom') or '(' + str(l.get('cat')) + ')')} {l.get('lu', '')}"; t2 = f"{I},{J} {b}/{fa['k']} {fa.get('ph', '')} {l.get('etat', '')} {('lu : ' + l['autre']) if l.get('autre') else ''}"
        for t, y in ((t1, h + 14), (t2, h + 28)): cv2.putText(c, t.encode('ascii', 'replace').decode()[:62], (4, y), 0, .42, (255, 255, 255), 1, cv2.LINE_AA)
        L.append(c)
    R_ = [np.concatenate(L[i:i + 4] + [np.zeros_like(L[0])] * (4 - len(L[i:i + 4])), 1) for i in range(0, len(L), 4)]; cv2.imwrite(a[0], np.concatenate(R_, 0), [1, 86])
