"""Base commune des outils « gens » : os, squelettes, lecture des maillages bruts, dessin dans l'espace des UV."""
import json, sys, os, numpy as np, cv2
RAC = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
BRUT = '/home/claude/raw/eq_gens/'
sys.path.insert(0, RAC + '/tools/ville')
CHOISIS = open(os.path.dirname(os.path.abspath(__file__)) + '/choisis.txt').read().split()
CORPS = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [c + ' ' + n for c in 'LR' for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
DOIGTS = [f'{c} Finger{d}{p}' for c in 'LR' for d in range(5) for p in ('', '1', '2')]
OS = CORPS + DOIGTS + ['MJaw', 'LEye', 'REye', 'Paupieres']           # 56 os ; les 22 premiers suffisent de loin
PARENT = {'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'MJaw': 'Head', 'LEye': 'Head', 'REye': 'Head', 'Paupieres': 'Head'}
for c in 'LR':
    PARENT.update({f'{c} Clavicle': 'Spine2', f'{c} UpperArm': f'{c} Clavicle', f'{c} Forearm': f'{c} UpperArm', f'{c} Hand': f'{c} Forearm', f'{c} Thigh': 'Pelvis', f'{c} Calf': f'{c} Thigh', f'{c} Foot': f'{c} Calf', f'{c} Toe0': f'{c} Foot'})
    for d in range(5): PARENT.update({f'{c} Finger{d}': f'{c} Hand', f'{c} Finger{d}1': f'{c} Finger{d}', f'{c} Finger{d}2': f'{c} Finger{d}1'})
IP = [OS.index(PARENT[b]) if b in PARENT else -1 for b in OS]
SEXE = lambda i: 'f' if 'female' in i else 'h'

def q2m(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def m2q(m):
    from math import sqrt
    t = np.trace(m[:3, :3])
    if t > 0: s = sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m)[:3])); j = (i + 1) % 3; k = (i + 2) % 3; s = sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0, 0, 0, 0]
        q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    q = np.array(q); return q / np.linalg.norm(q)
def trs(t, q): m = np.eye(4); m[:3, :3] = q2m(q); m[:3, 3] = t; return m

def lit_brut(ident):
    d = json.load(open(BRUT + f'brut/{ident}.json')); b = open(BRUT + f'brut/{ident}.bin', 'rb').read()
    g = lambda o, t, k: np.frombuffer(b, t, o['n'], o['off']).reshape(-1, k).copy()
    # repos : matrices monde (mètres, sans échelle) de tous les os d'origine
    rac = np.array(d['rac']).reshape(4, 4).T; W = []
    for o in d['os']:
        W.append((W[o['p']] if o['p'] >= 0 else rac) @ trs(o['t'], o['q']))
    noms = [o['n'].replace('Bip01 ', '') for o in d['os']]
    IB = [np.array(m).reshape(4, 4).T for m in d['ib']]
    A = W[0] @ IB[0]                                                    # espace du maillage -> monde au repos
    R = {n: np.block([[w[:3, :3] / np.cbrt(np.linalg.det(w[:3, :3])), w[:3, 3:]], [np.zeros((1, 3)), np.ones((1, 1))]]) for n, w in zip(noms, W)}
    prims = []
    for p in d['prims']:
        P = g(p['pos'], '<f4', 3) @ A[:3, :3].T + A[:3, 3]; N = g(p['nor'], '<f4', 3) @ np.linalg.inv(A[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        prims.append(dict(mat=p['mat'].split('_', 1)[1], tri=g(p['idx'], '<u4', 3).astype(np.int64), P=P, N=N, uv=g(p['uv'], '<f4', 2), J=g(p['jo'], '<u2', 4), w=g(p['we'], '<f4', 4), M={k.split('_', 2)[-1]: g(o, '<f4', 3) @ A[:3, :3].T for k, o in p['morphes'].items()}))
    return noms, R, prims

def os_vers(nom):
    if nom in OS: return nom
    if nom in ('MBottomLip', 'LMouthBottom', 'RMouthBottom', 'MTongue'): return 'MJaw'
    return 'Head'

def dessine_uv(uv, tri, val, S, ch=1, dtype=np.uint8, fond=0):
    """Remplit chaque triangle avec sa valeur dans une image S x S en espace UV."""
    im = np.full((S, S) if ch == 1 else (S, S, ch), fond, dtype); q = np.round(uv[tri] * S * 16).astype(np.int32)
    for k in range(len(tri)): cv2.fillConvexPoly(im, q[k], val[k].tolist() if ch > 1 else float(val[k]), cv2.LINE_8, 4)
    return im
