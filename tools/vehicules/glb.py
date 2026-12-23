"""Lecture et écriture de .glb en numpy (repère glTF : x gauche du véhicule, y haut, z avant). Pas de dépendance à Blender."""
import json, struct, io
import numpy as np
from PIL import Image
TY = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def _mat(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = n.get('rotation', (0, 0, 0, 1)); s = n.get('scale', (1, 1, 1))
    R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M[:3, :3] = R * np.array(s); M[:3, 3] = n.get('translation', (0, 0, 0)); return M

class Morceau:
    """Un maillage de la source : positions et normales dans le repère du monde, uv, triangles, nom complet (chemin des noeuds / matériau)."""
    def __init__(s, nom, mat, P, N, UV, F, C=None): s.nom, s.mat, s.P, s.N, s.UV, s.F, s.C = nom, mat, P, N, UV, F, C

def lire(chemin):
    d = open(chemin, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20+n]); b = d[20+n+8:]
    def acc(i):
        a = j['accessors'][i]; t = TY[a['componentType']]; c = NC[a['type']]; v = j['bufferViews'][a['bufferView']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); w = t().itemsize * c
        if st and st != w: r = np.lib.stride_tricks.as_strided(np.frombuffer(b, np.uint8, offset=o, count=(a['count']-1)*st+w), (a['count'], w), (st, 1)).copy().view(t).reshape(-1, c)
        else: r = np.frombuffer(b, t, a['count']*c, o).reshape(-1, c)
        if a.get('normalized'): r = r.astype(float) / np.iinfo(t).max
        return r
    def image(ti):
        if ti is None: return None
        im = j['images'][j['textures'][ti['index']]['source']]; v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
        return Image.open(io.BytesIO(b[o:o+v['byteLength']]))
    mats = []
    for m in j.get('materials', []):
        p = m.get('pbrMetallicRoughness', {}); mats.append(dict(nom=m.get('name', ''), couleur=p.get('baseColorFactor', [1, 1, 1, 1]), metal=p.get('metallicFactor', 1), rug=p.get('roughnessFactor', 1), emis=m.get('emissiveFactor', [0, 0, 0]), alpha=m.get('alphaMode', 'OPAQUE'), t_couleur=p.get('baseColorTexture'), t_normale=m.get('normalTexture'), t_mr=p.get('metallicRoughnessTexture'), t_emis=m.get('emissiveTexture')))
    out = []
    def va(i, M, ch):
        n = j['nodes'][i]; M = M @ _mat(n); ch = ch + '/' + n.get('name', '')
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                if p.get('mode', 4) != 4: continue
                A = p['attributes']; P = acc(A['POSITION']).astype(float); F = (acc(p['indices']).reshape(-1, 3) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)).astype(np.int64)
                Q = P @ M[:3, :3].T + M[:3, 3]; Nn = None
                if 'NORMAL' in A:
                    Nn = acc(A['NORMAL']).astype(float) @ np.linalg.inv(M[:3, :3]); Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
                if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1].copy()
                uv = acc(A['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in A else None
                C = acc(A['COLOR_0']).astype(float) if 'COLOR_0' in A else None
                mi = p.get('material'); out.append(Morceau(ch + '/' + (mats[mi]['nom'] if mi is not None else ''), mats[mi] if mi is not None else None, Q, Nn, uv, F, C))
        for c in n.get('children', []): va(c, M, ch)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: va(r, np.eye(4), '')
    return out, image, j

def ecrire(chemin, objets, extras=None):
    """objets : liste de dict(nom, attrs={'POSITION': (n,3) float32, …}, F=(m,3)). Un noeud et un maillage par objet, un matériau vide par nom de matériau."""
    j = dict(asset=dict(version='2.0', generator='atelier vehicules Lyon'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[]); B = bytearray(); mi = {}
    if extras: j['asset']['extras'] = extras
    def add(a, cible, norm=False):
        a = np.ascontiguousarray(a); 
        while len(B) % 4: B.append(0)
        j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, target=cible)); B.extend(a.tobytes())
        ct = {np.dtype(v): k for k, v in TY.items()}[a.dtype]; c = 1 if a.ndim == 1 else a.shape[1]
        q = dict(bufferView=len(j['bufferViews'])-1, componentType=ct, count=len(a), type={1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[c])
        if norm: q['normalized'] = True
        j['accessors'].append(q); return len(j['accessors'])-1
    for o in objets:
        A = {}
        for k, v in o['attrs'].items():
            n = v.dtype == np.uint8 and k != '_CANAL'; A[k] = add(v, 34962, n)
            if k == 'POSITION': j['accessors'][A[k]].update(min=v.min(0).tolist(), max=v.max(0).tolist())
        F = o['F'].reshape(-1); F = F.astype(np.uint16 if len(o['attrs']['POSITION']) < 65535 else np.uint32); I = add(F, 34963)
        m = o.get('mat', 'm')
        if m not in mi: mi[m] = len(j['materials']); j['materials'].append(dict(name=m))
        j['meshes'].append(dict(name=o['nom'], primitives=[dict(attributes=A, indices=I, material=mi[m])])); j['nodes'].append(dict(name=o['nom'], mesh=len(j['meshes'])-1, **({'extras': o['extras']} if o.get('extras') else {}))); j['scenes'][0]['nodes'].append(len(j['nodes'])-1)
    while len(B) % 4: B.append(0)
    j['buffers'] = [dict(byteLength=len(B))]; J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(chemin, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12+8+len(J)+8+len(B)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
