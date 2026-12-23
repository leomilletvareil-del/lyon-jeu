"""Lecture minimale de squelettes animés glTF / GLB avec numpy : nœuds, repos, pistes échantillonnées. Aucune dépendance."""
import json, struct, base64, os, numpy as np
TY = {5120: '<i1', 5121: '<u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def ouvre(f):
    b = open(f, 'rb').read()
    if b[:4] == b'glTF':
        n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); k = 20 + n; B = []
        while k < len(b): l = struct.unpack('<I', b[k:k + 4])[0]; B.append(b[k + 8:k + 8 + l]); k += 8 + l
        bufs = [B[0]] if B else []
    else:
        J = json.loads(b); bufs = [base64.b64decode(x['uri'].split(',')[1]) if x['uri'].startswith('data:') else open(os.path.join(os.path.dirname(f), x['uri']), 'rb').read() for x in J['buffers']]
    return J, bufs
def acces(J, bufs, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = np.dtype(TY[a['componentType']]); n = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); pas = v.get('byteStride') or t.itemsize * n; b = bufs[v['buffer']]
    if pas == t.itemsize * n: x = np.frombuffer(b, t, a['count'] * n, o).reshape(-1, n)
    else: x = np.stack([np.frombuffer(b, t, n, o + k * pas) for k in range(a['count'])])
    x = x.astype(np.float64)
    if a.get('normalized'): x = np.maximum(x / {1: 127 if 'i' in t.str else 255, 2: 32767 if 'i' in t.str else 65535}[t.itemsize], -1)
    return x
class Squelette:
    """noms, parent, repos (T, R, S locaux), anims : nom -> {(noeud, 'rotation'|'translation'|'scale') : (temps, valeurs)}"""
    def __init__(s, f):
        J, B = ouvre(f); s.J = J; N = J['nodes']; s.noms = [n.get('name', str(i)) for i, n in enumerate(N)]; s.parent = [-1] * len(N)
        for i, n in enumerate(N):
            for c in n.get('children', []): s.parent[c] = i
        s.T = np.array([n.get('translation', [0, 0, 0]) for n in N], float); s.R = np.array([n.get('rotation', [0, 0, 0, 1]) for n in N], float); s.S = np.array([n.get('scale', [1, 1, 1]) for n in N], float)
        for i, n in enumerate(N):
            if 'matrix' in n: m = np.array(n['matrix']).reshape(4, 4).T; s.T[i] = m[:3, 3]; sc = np.linalg.norm(m[:3, :3], axis=0); s.S[i] = sc; s.R[i] = m2q(m[:3, :3] / sc)
        ordre = []; pile = [i for i in range(len(N)) if s.parent[i] < 0]
        while pile: i = pile.pop(0); ordre.append(i); pile += N[i].get('children', [])
        s.ordre = ordre; s.anims = {}; s.lits = {}
        for a in J.get('animations', []):
            d = {}
            for c in a['channels']:
                if 'node' not in c['target']: continue
                p = a['samplers'][c['sampler']]; d[(c['target']['node'], c['target']['path'])] = (p, )
            s.anims[a.get('name', str(len(s.anims)))] = d
        s.B = B
    def echant(s, nom, ips=30):
        """Rotations et translations locales de tous les nœuds, à ips images par seconde : (n, nœuds, 4), (n, nœuds, 3), (n, nœuds, 3) échelles."""
        d = s.anims[nom]; tm = 0; V = {}
        for k, (p,) in d.items():
            t = acces(s.J, s.B, p['input'])[:, 0]; v = acces(s.J, s.B, p['output'])
            if p.get('interpolation') == 'CUBICSPLINE': v = v.reshape(len(t), 3, -1)[:, 1]
            V[k] = (t, v, p.get('interpolation', 'LINEAR')); tm = max(tm, t[-1])
        n = max(2, int(round(tm * ips)) + 1); x = np.arange(n) / ips; R = np.repeat(s.R[None], n, 0); T = np.repeat(s.T[None], n, 0); S = np.repeat(s.S[None], n, 0)
        for (i, q), (t, v, mode) in V.items():
            if q not in ('rotation', 'translation', 'scale'): continue
            j = np.clip(np.searchsorted(t, x, side='right') - 1, 0, len(t) - 1); k = np.minimum(j + 1, len(t) - 1); w = np.where(t[k] > t[j], (x - t[j]) / np.maximum(t[k] - t[j], 1e-9), 0).clip(0, 1)[:, None]
            if mode == 'STEP': w = w * 0
            a, b = v[j], v[k]
            if q == 'rotation': g = np.sign((a * b).sum(1, keepdims=True)); g[g == 0] = 1; r = a * (1 - w) + b * g * w; R[:, i] = r / np.linalg.norm(r, axis=1, keepdims=True)
            elif q == 'translation': T[:, i] = a * (1 - w) + b * w
            else: S[:, i] = a * (1 - w) + b * w
        return R, T, S
    def monde(s, R, T, S=None):
        """Positions et rotations globales. R (n, k, 4), T (n, k, 3)."""
        n = len(R); G = np.zeros_like(R); P = np.zeros_like(T); E = np.ones((n, R.shape[1], 3))
        for i in s.ordre:
            p = s.parent[i]
            if p < 0: G[:, i] = R[:, i]; P[:, i] = T[:, i]; E[:, i] = S[:, i] if S is not None else s.S[i]
            else: G[:, i] = qmul(G[:, p], R[:, i]); P[:, i] = P[:, p] + qrot(G[:, p], T[:, i] * E[:, p]); E[:, i] = E[:, p] * (S[:, i] if S is not None else s.S[i])
        return G, P
def qmul(a, b): return np.stack([a[..., 3] * b[..., 0] + a[..., 0] * b[..., 3] + a[..., 1] * b[..., 2] - a[..., 2] * b[..., 1], a[..., 3] * b[..., 1] - a[..., 0] * b[..., 2] + a[..., 1] * b[..., 3] + a[..., 2] * b[..., 0], a[..., 3] * b[..., 2] + a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0] + a[..., 2] * b[..., 3], a[..., 3] * b[..., 3] - a[..., 0] * b[..., 0] - a[..., 1] * b[..., 1] - a[..., 2] * b[..., 2]], -1)
def qinv(a): return a * np.array([-1, -1, -1, 1.])
def qrot(q, v): u = q[..., :3]; t = 2 * np.cross(u, v); return v + q[..., 3:] * t + np.cross(u, t)
def qnorm(q): return q / np.linalg.norm(q, axis=-1, keepdims=True)
def qentre(a, b):
    """Rotation la plus courte de a vers b (vecteurs unitaires)."""
    c = np.cross(a, b); w = 1 + (a * b).sum(-1, keepdims=True); return qnorm(np.concatenate([c, np.maximum(w, 1e-9)], -1))
def m2q(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j = (i + 1) % 3; k = (i + 2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0, 0, 0, 0]; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    q = np.array(q, float); return q / np.linalg.norm(q)
