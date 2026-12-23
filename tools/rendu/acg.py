"""Lecture directe des matériaux ambientCG (CC0) dans les archives communes, sans rien extraire.
   python3 -I tools/rendu/acg.py planche <sortie.jpg> <préfixe|id,id,…> [début] [colonnes]   -> planche contact (couleur + aperçu)"""
import json, os, re, sys, numpy as np, cv2
RAW = '/home/claude/raw/ambientcg/dataset_0%d.tar'
IDX = '/home/claude/raw/eq_lumiere/index_tar.json'
_idx = None
def index():
    global _idx
    if _idx is None:
        if not os.path.exists(IDX):
            import tarfile
            d = {}
            for i in range(8):
                with tarfile.open(RAW % i) as t:
                    for m in t:
                        if m.isfile(): d[m.name] = (i, m.offset_data, m.size)
            json.dump(d, open(IDX, 'w'))
        _idx = json.load(open(IDX))
    return _idx
def octets(nom):
    i, o, n = index()[nom]
    with open(RAW % i, 'rb') as f: f.seek(o); return f.read(n)
def image(nom, drap=cv2.IMREAD_COLOR): return cv2.imdecode(np.frombuffer(octets(nom), np.uint8), drap)
def carte(ident, quoi):
    """quoi : Color, NormalGL, Roughness, AmbientOcclusion, Displacement, Metalness, Opacity"""
    n = f'{ident}_1K-JPG_{ident}_1K-JPG_{quoi}.jpg'
    return image(n) if n in index() else None
def ids(prefixe):
    return sorted({n.split('_')[0] for n in index() if re.fullmatch(prefixe + r'\d+[A-Z]*', n.split('_')[0])})
def planche(sortie, sel, debut=0, col=8, cote=230, lignes=5):
    L = sel.split(',') if ',' in sel or re.search(r'\d', sel) else ids(sel)
    L = L[debut:debut + col * lignes]; H = -(-len(L) // col)
    im = np.full((H * (cote + 18), col * cote, 3), 30, np.uint8)
    for k, i in enumerate(L):
        c = carte(i, 'Color')
        if c is None: continue
        y, x = k // col * (cote + 18), k % col * cote
        im[y:y + cote, x:x + cote] = cv2.resize(c, (cote, cote), interpolation=cv2.INTER_AREA)
        cv2.putText(im, i, (x + 3, y + cote + 14), cv2.FONT_HERSHEY_SIMPLEX, .45, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(sortie, im, [cv2.IMWRITE_JPEG_QUALITY, 88]); print(sortie, len(L))
if __name__ == '__main__' and sys.argv[1] == 'planche':
    planche(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 0, int(sys.argv[5]) if len(sys.argv) > 5 else 8)
