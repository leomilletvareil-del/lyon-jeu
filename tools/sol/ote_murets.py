"""Dernier filet : ôte de la physique (couche « murets » des tuiles) les murets et clôtures que rues_libres.mjs trouve encore en travers d'une file. Le dessin reste ; la voiture passe.
usage : node tools/sol/rues_libres.mjs [--ville] --murets /tmp/m.json ; python3 tools/sol/ote_murets.py /tmp/m.json"""
import sys, os, json, struct, gzip
import numpy as np
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def brut(f):
    """{nom: (octets tels quels, type)} : rien n'est recompressé"""
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; idx = json.loads(b[8:8 + n]); base = (8 + n + 3) & ~3; return {k: (b[base + o:base + o + l], t) for k, (o, l, t) in idx.items()}
def ecrit(f, d):
    idx, blobs, off = {}, [], 0
    for k, (b, t) in d.items(): idx[k] = [off, len(b), t]; b = b + b'\0' * (-len(b) % 4); blobs.append(b); off += len(b)
    j = json.dumps(idx, separators=(',', ':')).encode()
    with open(f + '.tmp', 'wb') as q: q.write(b'LYPK' + struct.pack('<I', len(j)) + j + b'\0' * (-(8 + len(j)) % 4)); [q.write(b) for b in blobs]
    os.replace(f + '.tmp', f)
if __name__ == '__main__':
    G = json.load(open(sys.argv[1])); n = 0
    for k, l in G.items():
        f = f'{RAC}/public/ville/sol/t_{k}.pk'; d = brut(f); m = json.loads(gzip.decompress(d['meta'][0])); q = np.frombuffer(gzip.decompress(d['murets'][0]), np.uint16).reshape(-1, 6); l = [i for i in l if i < len(q)]; q = np.delete(q, l, 0); n += len(l); m['murets'][0] = len(q)
        d['meta'] = (gzip.compress(json.dumps(m, ensure_ascii=False, separators=(',', ':')).encode(), 9, mtime=0), d['meta'][1]); d['murets'] = (gzip.compress(q.tobytes(), 9, mtime=0), d['murets'][1]); ecrit(f, d)
    print('murets ôtés de la physique', n, 'dans', len(G), 'secteurs')
