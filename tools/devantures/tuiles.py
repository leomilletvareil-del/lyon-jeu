"""Lire et réécrire les paquets de façades sans toucher aux images. Verrou de FAÇADES-PHOTO par secteur (tools/facades/locaux.py) ; écriture atomique, refusée si le paquet a changé entre-temps."""
import os, json, gzip, struct, fcntl, contextlib
FAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/public/ville/facades/'
@contextlib.contextmanager
def verrou(I, J):
    with open(f'/tmp/lyon-verrou-pk_{I}_{J}', 'w') as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try: yield
        finally: fcntl.flock(f, fcntl.LOCK_UN)
def marque(p): s = os.stat(p); return s.st_ino, s.st_mtime_ns, s.st_size
def lit(p):
    """-> ({nom: objet} des tuiles, index brut, octets, empreinte du fichier)"""
    m = marque(p); b = open(p, 'rb').read(); assert b[:4] == b'LYPK'; n = struct.unpack('<I', b[4:8])[0]; idx = json.loads(b[8:8 + n]); base = (8 + n + 3) & ~3; T = {}
    for k, (o, l, t) in idx.items():
        if k.startswith('t_'): d = b[base + o:base + o + l]; T[k] = json.loads(gzip.decompress(d) if t.endswith('.gz') else d)
    return T, idx, b[base:], m
def ecrit(p, T, idx, corps, m):
    """les tuiles T remplacent les anciennes, tout le reste est recopié octet pour octet ; False si le fichier a changé depuis la lecture"""
    out, blobs, off = {}, [], 0
    for k, (o, l, t) in idx.items():
        if k in T: d = json.dumps(T[k], ensure_ascii=False, separators=(',', ':')).encode(); d = gzip.compress(d, 9, mtime=0) if t.endswith('.gz') else d
        else: d = corps[o:o + l]
        out[k] = [off, len(d), t]; pad = -len(d) % 4; blobs.append(d + b'\0' * pad); off += len(d) + pad
    j = json.dumps(out, separators=(',', ':')).encode(); t = p + '.dv.tmp'
    with open(t, 'wb') as f:
        f.write(b'LYPK' + struct.pack('<I', len(j)) + j + b'\0' * (-(8 + len(j)) % 4))
        for d in blobs: f.write(d)
    if marque(p) != m: os.remove(t); return False
    os.replace(t, p); return True
