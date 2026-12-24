"""Écrit un paquet .pk (voir src/core/paquet.js). ecrit(chemin, {nom: (octets|objet|ndarray, type)})"""
import json, struct, gzip, numpy as np

def ecrit(path, items):
    idx, blobs, off = {}, [], 0
    for nom, (d, t) in items.items():
        if t.startswith('json'):
            d = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
        elif isinstance(d, np.ndarray):
            d = d.tobytes()
        if t.endswith('.gz'):
            d = gzip.compress(d, 9, mtime=0)
        idx[nom] = [off, len(d), t]
        pad = -len(d) % 4
        blobs.append(d + b'\0' * pad); off += len(d) + pad
    j = json.dumps(idx, separators=(',', ':')).encode()
    with open(path, 'wb') as f:
        f.write(b'LYPK' + struct.pack('<I', len(j)) + j + b'\0' * (-(8 + len(j)) % 4))
        for b in blobs: f.write(b)

def lit(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; idx = json.loads(b[8:8 + n]); base = (8 + n + 3) & ~3
    out = {}
    for k, (o, l, t) in idx.items():
        d = b[base + o:base + o + l]
        if t.endswith('.gz'): d = gzip.decompress(d)
        out[k] = json.loads(d) if t.startswith('json') else d
    return out
