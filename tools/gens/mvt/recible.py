"""Porte un mouvement capturé (100STYLE, CMU, Quaternius) sur le squelette Rocketbox « homme ».
Principe : les deux squelettes sont mis dans la même posture de référence (bras en croix, jambes dans l'axe de la source) ; chaque os reçoit ensuite
la même rotation que son équivalent. Le bassin est mis à l'échelle de la jambe, puis les chevilles sont ramenées par cinématique inverse
exactement là où elles étaient (à l'échelle), et les pieds posés sont immobilisés : aucun glissement ne vient du portage.
  R = Reciblage('100style', fichier) ; m = R.clip(nom?, ips=30)  -> dict(q (n, 52, 4) rotations locales, t (n, 3) bassin en m, appui (n, 2), ips)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np
from lit_gltf import *
import commun
from commun import OS, IP, BRUT, lit_brut, m2q as mq
NB = 52; I = {o: k for k, o in enumerate(OS)}
def cotes(f): return {**{f'L {k}': v[0] for k, v in f.items()}, **{f'R {k}': v[1] for k, v in f.items()}}
NOMS = {
    '100style': {'Pelvis': 'Hips', 'Spine': 'Chest', 'Spine1': 'Chest2', 'Spine2': 'Chest4', 'Neck': 'Neck', 'Head': 'Head', **cotes({k: (f'Left{v}', f'Right{v}') for k, v in {'Clavicle': 'Collar', 'UpperArm': 'Shoulder', 'Forearm': 'Elbow', 'Hand': 'Wrist', 'Thigh': 'Hip', 'Calf': 'Knee', 'Foot': 'Ankle', 'Toe0': 'Toe'}.items()})},
    'cmu': {'Pelvis': 'root', 'Spine': 'lowerback', 'Spine1': 'upperback', 'Spine2': 'thorax', 'Neck': 'lowerneck', 'Head': 'head', **cotes({k: ('l' + v, 'r' + v) for k, v in {'Clavicle': 'clavicle', 'UpperArm': 'humerus', 'Forearm': 'radius', 'Hand': 'wrist', 'Thigh': 'femur', 'Calf': 'tibia', 'Foot': 'foot', 'Toe0': 'toes'}.items()})},
    'ual': {'Pelvis': 'DEF-hips', 'Spine': 'DEF-spine.001', 'Spine1': 'DEF-spine.002', 'Spine2': 'DEF-spine.003', 'Neck': 'DEF-neck', 'Head': 'DEF-head', **cotes({k: (f'DEF-{v}.L', f'DEF-{v}.R') for k, v in {'Clavicle': 'shoulder', 'UpperArm': 'upper_arm', 'Forearm': 'forearm', 'Hand': 'hand', 'Thigh': 'thigh', 'Calf': 'shin', 'Foot': 'foot', 'Toe0': 'toe'}.items()})},
}
for d, n in enumerate(('thumb', 'f_index', 'f_middle', 'f_ring', 'f_pinky')):
    for p in range(3):
        for c in 'LR': NOMS['ual'][f'{c} Finger{d}' + ('' if p == 0 else str(p))] = f'DEF-{n}.0{p + 1}.{c}'
NOMS['ual2'] = {'Pelvis': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head', **cotes({k: (f'{v}_l', f'{v}_r') for k, v in {'Clavicle': 'clavicle', 'UpperArm': 'upperarm', 'Forearm': 'lowerarm', 'Hand': 'hand', 'Thigh': 'thigh', 'Calf': 'calf', 'Foot': 'foot', 'Toe0': 'ball'}.items()})}
for d, n in enumerate(('thumb', 'index', 'middle', 'ring', 'pinky')):
    for p in range(3):
        for c in 'LR': NOMS['ual2'][f'{c} Finger{d}' + ('' if p == 0 else str(p))] = f'{n}_0{p + 1}_{c.lower()}'
SUITE = {'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Calf', 'Calf': 'Foot'}
_, REPOS, _ = lit_brut('male-adult-07')
PT = np.array([REPOS[o][:3, 3] if o in REPOS else [0, 0, 0] for o in OS[:NB]]); GT = np.array([mq(REPOS[o]) if o in REPOS else [0, 0, 0, 1] for o in OS[:NB]])
LT = np.array([qrot(qinv(GT[IP[k]]), PT[k] - PT[IP[k]]) if IP[k] >= 0 else PT[k] for k in range(NB)])                 # translations locales
_z = np.load(BRUT + 'npz/m_walk_neutral_01.npz')['q'].astype(float).mean(0); DOIGTS = qnorm(_z[22:52])                     # doigts détendus
un = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def aplat(v): v = v * np.array([1, 0, 1.]); return un(v)

class Reciblage:
    def __init__(s, genre, f):
        s.g = genre; s.sq = Squelette(f); s.tourne = genre == 'ual2'        # ual2 regarde vers -z : demi-tour
        if s.tourne: brut = s.sq.monde; s.sq.monde = lambda *a: (lambda G, P: (qmul(np.broadcast_to(np.array([0, 1., 0, 0]), G.shape), G), P * [-1, 1, -1]))(*brut(*a)[:2])
        N = NOMS[genre]; ix = {n: i for i, n in enumerate(s.sq.noms)}; s.ix = {I[o]: ix[n] for o, n in N.items() if n in ix and o in I}
        G0, P0 = s.sq.monde(s.sq.R[None], s.sq.T[None]); s.G0, s.P0 = G0[0], P0[0]
        # posture de référence de la cible : chaque segment aligné sur celui de la source au repos
        A = np.tile([0, 0, 0, 1.], (NB, 1)); src = lambda o: s.P0[s.ix[I[o]]]
        for c in 'LR':
            for a, b in SUITE.items(): A[I[f'{c} {a}']] = qentre(un(PT[I[f'{c} {b}']] - PT[I[f'{c} {a}']]), un(src(f'{c} {b}') - src(f'{c} {a}')))
            A[I[f'{c} Foot']] = qentre(aplat(PT[I[f'{c} Toe0']] - PT[I[f'{c} Foot']]), aplat(src(f'{c} Toe0') - src(f'{c} Foot'))); A[I[f'{c} Toe0']] = A[I[f'{c} Foot']]
            if genre == 'cmu': A[I[f'{c} Foot']] = A[I[f'{c} Toe0']] = qentre(aplat(PT[I[f'{c} Toe0']] - PT[I[f'{c} Foot']]), np.array([0, 0, 1.]))
            h = I[f'{c} Hand']; d = un(PT[I[f'{c} Finger2']] - PT[h]); x = np.array([1. if c == 'L' else -1, 0, 0]); q = qentre(d, x); p = un((qrot(q, PT[I[f'{c} Finger01']] - PT[h])) * np.array([0, 1, 1.])); q = qmul(qentre(p, np.array([0, 0, 1.])), q); A[h] = q  # paume vers le sol, pouce vers l'avant
            for k in range(22, NB):
                if OS[k].startswith(c + ' F'): A[k] = q
            # l'avant-bras partage la torsion entre coude et poignet
            f = I[f'{c} Forearm']; fx = un(PT[h] - PT[f]); pf = qrot(A[f], PT[I[f'{c} Finger01']] - PT[h]); pf = un(pf * np.array([0, 1, 1.])); t = qentre(pf, np.array([0, 0, 1.])); A[f] = qmul(qnorm(np.array([0, 0, 0, 1.]) + t), A[f])
        s.A = A; hs = (src('L Thigh') + src('R Thigh')) / 2; js = lambda c: np.linalg.norm(src(f'{c} Calf') - src(f'{c} Thigh')) + np.linalg.norm(src(f'{c} Foot') - src(f'{c} Calf'))
        s.jambe = (js('L') + js('R')) / 2; jt = np.linalg.norm(PT[I['L Calf']] - PT[I['L Thigh']]) + np.linalg.norm(PT[I['L Foot']] - PT[I['L Calf']]); s.k = jt / s.jambe * {'cmu': 1.0, '100style': 1.0, 'ual': 1.0, 'ual2': 1.0}[genre]; void = hs; s.long = jt
    def clip(s, nom=None, ips=30, sol=True, debut=0, fin=None, nettoie=True):
        nom = nom or list(s.sq.anims)[0]; nom = nom if nom in s.sq.anims else 'Armature|' + nom; R, T, S = s.sq.echant(nom, 60); b = slice(int(debut * 60), int(fin * 60) if fin else None); R, T, S = R[b], T[b], S[b]; Gs, Ps = s.sq.monde(R, T, S); n = len(R); G = np.zeros((n, NB, 4))
        for k in range(NB):
            if k in s.ix: j = s.ix[k]; G[:, k] = qmul(qmul(Gs[:, j], qinv(s.G0[j])), np.broadcast_to(qmul(s.A[k], GT[k]), (n, 4)))
            elif k >= 22: G[:, k] = qmul(G[:, IP[k]], np.broadcast_to(DOIGTS[k - 22], (n, 4)))
            else: G[:, k] = G[:, IP[k]]
        G = qnorm(G); piv = (Ps[:, s.ix[I['L Thigh']]] + Ps[:, s.ix[I['R Thigh']]]) / 2; che = [Ps[:, s.ix[I[f'{c} Foot']]] for c in 'LR']; ort = [Ps[:, s.ix[I[f'{c} Toe0']]] for c in 'LR']
        # hauteur du sol de la source : le plus bas des appuis
        def bas(v): return np.percentile(v, 4)
        y0 = min(bas(che[0][:, 1]), bas(che[1][:, 1])) if sol else 0; k = s.k; off = PT[I['L Foot'], 1]
        P0 = piv * k; P0[:, 1] = (piv[:, 1] - y0) * k + off if sol else P0[:, 1]
        cible = [np.stack([c[:, 0] * k, (c[:, 1] - y0) * k + off if sol else c[:, 1] * k, c[:, 2] * k], 1) for c in che]
        P = enchaine(G, P0); appui = np.zeros((n, 2), bool)
        if nettoie:
            for j, c in enumerate('LR'):
                P2 = jambe(G, P, c, cible[j]); appui[:, j] = appuis(P[:, I[f'{c} Toe0']], P[:, I[f'{c} Foot']])
            for j, c in enumerate('LR'): fixe(G, P, c, appui[:, j])
        q = local(G); m = max(1, 60 // ips); return dict(q=continu(q[::m]), t=P[::m, 0].copy(), appui=appui[::m], ips=60 / m)

def enchaine(G, p0):
    P = np.zeros(G.shape[:2] + (3,)); P[:, 0] = p0
    for k in range(1, NB): P[:, k] = P[:, IP[k]] + qrot(G[:, IP[k]], np.broadcast_to(LT[k], (len(G), 3)))
    return P
def local(G):
    q = np.zeros_like(G); q[:, 0] = G[:, 0]
    for k in range(1, NB): q[:, k] = qmul(qinv(G[:, IP[k]]), G[:, k])
    return qnorm(q)
def continu(q):
    q = q.copy(); s = np.sign((q[1:] * q[:-1]).sum(-1)); s[s == 0] = 1; q[1:] *= np.cumprod(s, 0)[..., None]; return q
def jambe(G, P, c, A):
    """Cinématique inverse : cheville en A, genou dans son plan actuel, pied gardé dans son orientation. Modifie G et P."""
    h, g, a, o = (I[f'{c} {x}'] for x in ('Thigh', 'Calf', 'Foot', 'Toe0')); H, K, C = P[:, h], P[:, g], P[:, a]; L1 = np.linalg.norm(K - H, axis=1, keepdims=True); L2 = np.linalg.norm(C - K, axis=1, keepdims=True); d = A - H; D = np.linalg.norm(d, axis=1, keepdims=True); mx = (L1 + L2) * .9985; Dc = np.minimum(D, mx); d = d / D
    ca = np.clip((L1 ** 2 + Dc ** 2 - L2 ** 2) / (2 * L1 * Dc), -1, 1); sa = np.sqrt(1 - ca ** 2); p = K - H; av = qrot(G[:, 0], qrot(qinv(GT[0]), np.array([0, 0, 1.]))[None].repeat(len(G), 0)); p = p + av * .03; p = p - d * (p * d).sum(1, keepdims=True); p = un(p); K2 = H + d * ca * L1 + p * sa * L1; C2 = H + d * Dc
    q1 = qentre(un(K - H), un(K2 - H)); G[:, h] = qnorm(qmul(q1, G[:, h])); dk = qrot(q1, C - K); q2 = qentre(un(dk), un(C2 - K2)); G[:, g] = qnorm(qmul(q2, qmul(q1, G[:, g]))); P[:, g] = K2; P[:, a] = C2; P[:, o] = C2 + qrot(G[:, a], np.broadcast_to(LT[o], C2.shape)); return P
def appuis(T, C, ips=60):
    """Pied posé : pointe basse et presque immobile, sans trous ni éclats de moins de 60 ms."""
    v = np.zeros(len(T)); v[1:-1] = np.linalg.norm((T[2:] - T[:-2])[:, [0, 2]], axis=1) * ips / 2; v[0], v[-1] = v[1], v[-2]; v = np.convolve(np.pad(v, 2, 'edge'), np.ones(5) / 5, 'valid'); y = T[:, 1]; b = np.percentile(y, 5); a = (v < .42) & (y < b + .045)
    for _ in range(2):
        for etat, dur in ((False, 4), (True, 4)):
            i = 0
            while i < len(a):
                j = i
                while j < len(a) and a[j] == a[i]: j += 1
                if a[i] == etat and j - i < dur and i > 0 and j < len(a): a[i:j] = not etat
                i = j
    return a
def fixe(G, P, c, appui, fondu=7):
    """Immobilise la pointe du pied pendant chaque appui ; l'écart est réparti sur les images voisines."""
    o, a = I[f'{c} Toe0'], I[f'{c} Foot']; T = P[:, o]; n = len(T); D = np.zeros((n, 3)); W = np.zeros(n); i = 0; S = []
    while i < n:
        if not appui[i]: i += 1; continue
        j = i
        while j < n and appui[j]: j += 1
        m = np.median(T[i:j], 0); m[1] = max(PT[o, 1], min(m[1], PT[o, 1] + .012)); D[i:j] = m - T[i:j]; S.append((i, j)); i = j
    for s, (i, j) in enumerate(S):                                         # raccord doux avant et après l'appui
        a0 = S[s - 1][1] if s else 0; b0 = S[s + 1][0] if s + 1 < len(S) else n; k = min(fondu, max(1, (i - a0) // 2))
        for e in range(1, k + 1):
            if i - e >= a0: w = .5 + .5 * np.cos(np.pi * e / (k + 1)); D[i - e] += D[i] * w
        k = min(fondu, max(1, (b0 - j) // 2))
        for e in range(k):
            if j + e < b0: w = .5 + .5 * np.cos(np.pi * (e + 1) / (k + 1)); D[j + e] += D[j - 1] * w
    bas = PT[o, 1] - (T[:, 1] + D[:, 1]); D[:, 1] += np.maximum(bas, 0); jambe(G, P, c, P[:, a] + D)
def directe(q, t):
    """Positions des os à partir des rotations locales."""
    G = np.zeros((len(q), NB, 4)); G[:, 0] = q[:, 0]
    for k in range(1, NB): G[:, k] = qmul(G[:, IP[k]], q[:, k])
    return G, enchaine(G, t)
def glisse(q, t, appui, ips):
    """Glissement de la pointe pendant les appuis, en cm par appui (médiane, 95 %)."""
    _, P = directe(q, t); r = []
    for j, c in enumerate('LR'):
        T = P[:, I[f'{c} Toe0']][:, [0, 2]]; i = 0
        while i < len(T):
            if not appui[i, j]: i += 1; continue
            e = i
            while e < len(T) and appui[e, j]: e += 1
            if e - i > 2: r.append(np.linalg.norm(T[i:e] - T[i:e].mean(0), axis=1).max() * 200)
            i = e
    return (float(np.median(r)), float(np.percentile(r, 95))) if r else (0., 0.)
def essai(L, f='/tmp/essai_clips'):
    """Écrit des clips pour le studio : L = [(nom, m)]."""
    import json; b = b''; J = {}
    for n, m in L: J[n] = dict(off=len(b) // 4, n=len(m['q']), ips=m['ips'], appui=m['appui'].astype(int).tolist()); b += np.concatenate([m['q'].reshape(len(m['q']), -1), m['t']], 1).astype('<f4').tobytes()
    open(f + '.bin', 'wb').write(b); json.dump(J, open(f + '.json', 'w'))
