"""Écrit un .glb (triangles indexés, images WebP). La compression meshopt est faite ensuite par compresse.mjs."""
import json, struct, numpy as np


def ecrit(path, noeuds, images, materiaux):
    """noeuds : [{nom, prims:[{attrs:{POSITION,NORMAL,TEXCOORD_0,…}, idx, mat}]}] ; images : [octets webp] ; materiaux : dicts glTF"""
    acc, bv, blob = [], [], bytearray()

    def vue(b, cible=None):
        while len(blob) % 4: blob.append(0)
        bv.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b), **({'target': cible} if cible else {})}); blob.extend(b)
        return len(bv) - 1
    CT = {np.dtype('f4'): 5126, np.dtype('u4'): 5125, np.dtype('u2'): 5123, np.dtype('u1'): 5121}
    TY = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}

    def acces(a, cible, norm=False):
        a = np.ascontiguousarray(a); d = 1 if a.ndim == 1 else a.shape[1]
        x = {'bufferView': vue(a.tobytes(), cible), 'componentType': CT[a.dtype], 'count': len(a), 'type': TY[d]}
        if norm: x['normalized'] = True
        if cible == 34962: x['min'] = np.asarray(a.min(0)).reshape(-1).tolist(); x['max'] = np.asarray(a.max(0)).reshape(-1).tolist()
        acc.append(x); return len(acc) - 1
    meshes, nodes = [], []
    for n in noeuds:
        pr = []
        for p in n['prims']:
            at = {k: acces(v, 34962, k.startswith('COLOR') and v.dtype != np.float32) for k, v in p['attrs'].items()}
            i = p['idx']; i = i.astype('u2') if len(p['attrs']['POSITION']) < 65535 else i.astype('u4')
            pr.append({'attributes': at, 'indices': acces(i, 34963), 'material': p['mat']})
        meshes.append({'name': n['nom'], 'primitives': pr}); nodes.append({'name': n['nom'], 'mesh': len(meshes) - 1})
    ims = [{'bufferView': vue(b), 'mimeType': 'image/webp'} for b in images]
    while len(blob) % 4: blob.append(0)
    j = {'asset': {'version': '2.0', 'generator': 'lyon monuments'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
         'materials': materiaux, 'accessors': acc, 'bufferViews': bv, 'buffers': [{'byteLength': len(blob)}]}
    if ims:
        j['images'] = ims; j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]
        j['textures'] = [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(ims))]
        j['extensionsUsed'] = ['EXT_texture_webp']; j['extensionsRequired'] = ['EXT_texture_webp']
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(blob)) + b'BIN\0' + bytes(blob))
