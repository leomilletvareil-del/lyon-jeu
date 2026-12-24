"""Matières ambientCG (CC0) prises une par une à distance : les archives locales ont été effacées, mais leur table (nom -> archive, position, taille) reste ;
on ne télécharge donc que l'image voulue (requête partielle), gardée dans /home/claude/raw/eq_boutiques/tex/.
   python3 tools/boutiques/acg_loin.py Wood066 Tiles133A        python3 tools/boutiques/acg_loin.py --cherche WoodFloor"""
import json, os, re, subprocess, sys, time, numpy as np, cv2
IDX, TEX = '/home/claude/raw/eq_lumiere/index_tar.json', '/home/claude/raw/eq_boutiques/tex/'; URL = 'https://huggingface.co/datasets/nyuuzyou/ambientcg/resolve/main/dataset_0%d.tar'
if not os.path.exists(IDX): IDX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interieurs', 'kit', 'index_acg.json')
_i = None
def index():
    global _i
    if _i is None: _i = json.load(open(IDX))
    return _i
def fichier(ident, quoi='Color'):
    """chemin local de la carte (téléchargée au besoin), ou None si elle n'existe pas"""
    p = f'{TEX}{ident}_{quoi}.jpg'
    if os.path.exists(p): return p
    e = index().get(f'{ident}_1K-JPG_{ident}_1K-JPG_{quoi}.jpg')
    if not e: return None
    i, o, n = e; os.makedirs(TEX, exist_ok=True)
    for k in range(7):
        subprocess.run(['curl', '-sSL', '-m', '120', '-r', f'{o}-{o + n - 1}', '-o', p + '.tmp', URL % i], capture_output=True)
        if os.path.exists(p + '.tmp') and os.path.getsize(p + '.tmp') == n and cv2.imread(p + '.tmp') is not None: os.replace(p + '.tmp', p); return p
        time.sleep(3 * (k + 1))
    print('ÉCHEC', ident, quoi); return None
def carte(ident, quoi='Color', drap=cv2.IMREAD_COLOR):
    p = fichier(ident, quoi); return cv2.imread(p, drap) if p else None
def ids(motif): return sorted({m[1] for n in index() if (m := re.match(r'([A-Za-z]+\d+[A-Z]*)_1K-JPG_', n)) and re.search(motif, m[1])})
if __name__ == '__main__':
    if sys.argv[1] == '--cherche': print(len(L := ids(sys.argv[2])), ' '.join(L))
    else:
        for a in sys.argv[1:]: print(a, [q for q in ('Color', 'NormalGL', 'Roughness') if fichier(a, q)])
