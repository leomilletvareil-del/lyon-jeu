"""Prépare l'entrée de lod.mjs (positions, normales + UV, groupes de triangles par page et option)."""
from commun import *
from garde_robe import GARDE_ROBE
for i in sys.argv[1:] or CHOISIS:
    b = np.load(BRUT + f'etape/{i}.npz'); t = b['tri']; pg = b['page'][t[:, 0]]; op = b['opt'][t[:, 0]]; G = []; B = [b['P'].astype('<f4').tobytes(), np.hstack([b['N'], b['uv']]).astype('<f4').tobytes()]
    for p in range(7):
        for o in range(8):
            m = (pg == p) & (op == o)
            if m.any(): G.append(dict(page=p, opt=o, m=int(m.sum()))); B.append(t[m].astype('<u4').tobytes())
    json.dump(dict(n=len(b['P']), groupes=G, raide=bool(GARDE_ROBE[i].get('gilet'))), open(BRUT + f'etape/{i}.lodin.json', 'w')); open(BRUT + f'etape/{i}.lodin.bin', 'wb').write(b''.join(B))
