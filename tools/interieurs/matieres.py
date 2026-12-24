"""Matières des vrais intérieurs, communes à tous les lieux : public/assets/interieurs/mat/<nom>_c.webp (couleur) et _n.webp (rugosité, normale), tirées d'ambientCG (CC0).
   python3 tools/interieurs/matieres.py [<dossier des .pk>]     fabrique celles que réclament les lieux et qui manquent (les .pk viennent de la ferme sans elles)"""
import gzip, json, os, struct, sys, numpy as np, cv2
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/boutiques'); import acg_loin as acg
PUB, COTE = RAC + '/public/assets/interieurs/', 768
def meta(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; t = json.loads(b[8:8 + n]); d, l, _ = t['meta']
    for o in range(8 + n, 8 + n + 16):
        try: return json.loads(gzip.decompress(b[o + d:o + d + l]))
        except Exception: pass
def webp(im, q): return cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
def matiere(t):
    a, b = f'{PUB}mat/{t}_c.webp', f'{PUB}mat/{t}_n.webp'
    if os.path.exists(a) and os.path.exists(b): return False
    if acg.fichier(t, 'Color') is None and t.startswith('Vichy'): import re; src = open(RAC + '/tools/interieurs/bouchon.py').read(); d = {'np': np}; exec(src[src.index('def vichy('):].split('\ndef ')[0].split('\n@')[0], d); cv2.imwrite(f'{acg.TEX}{t}_Color.jpg', d['vichy'](*(((36, 74, 128),) if 'Bleu' in t else ()))[..., ::-1])   # toiles à carreaux dessinées par les scènes
    r = lambda im: cv2.resize(im, (COTE, COTE), interpolation=cv2.INTER_AREA); c, n, g = acg.carte(t, 'Color'), acg.carte(t, 'NormalGL'), acg.carte(t, 'Roughness'); n = r(n) if n is not None else np.full((COTE, COTE, 3), (255, 128, 128), np.uint8); g = r(g)[..., 0] if g is not None else np.full((COTE, COTE), 150, np.uint8)
    for p, d in ((a, webp(r(c), 76)), (b, webp(np.stack([g, n[..., 1], n[..., 2]], -1), 80))): open(p + '.tmp', 'wb').write(d); os.replace(p + '.tmp', p)
    return True
if __name__ == '__main__':
    D = sys.argv[1] if len(sys.argv) > 1 else PUB; os.makedirs(PUB + 'mat', exist_ok=True); noms = sorted({m['tex'] for f in os.listdir(D) if f.endswith('.pk') for m in meta(f'{D}/{f}')['mats']}); print(sum(matiere(t) for t in noms), 'fabriquées sur', len(noms), ':', ' '.join(noms)); print(sum(os.path.getsize(f'{PUB}mat/{f}') for f in os.listdir(PUB + 'mat')) // 1000, 'ko en tout')
