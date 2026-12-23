"""Tableaux bruts partagés avec Node (voir allege_niveaux.mjs)."""
import json, struct, numpy as np
TY = {np.dtype('f4'): 'f4', np.dtype('u1'): 'u1', np.dtype('u4'): 'u4'}


def ecrit(path, at, idx):
    A = {**{k: np.ascontiguousarray(v) for k, v in at.items()}, 'idx': np.ascontiguousarray(idx.astype('u4'))}; H = json.dumps({k: [TY[v.dtype], 1 if v.ndim == 1 else v.shape[1], len(v)] for k, v in A.items()}).encode()
    with open(path, 'wb') as f: f.write(struct.pack('<I', len(H)) + H); [f.write(v.tobytes()) for v in A.values()]


def lit(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + n]); o = 4 + n; A = {}
    for k, (t, c, m) in H.items(): l = np.dtype(t).itemsize * c * m; a = np.frombuffer(b[o:o + l], t); A[k] = a if c == 1 else a.reshape(-1, c); o += l
    idx = A.pop('idx'); return A, idx
