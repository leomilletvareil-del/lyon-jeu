"""Points levés du plan à 10 cm, tous arrondissements réunis, rangés par secteur -> /home/claude/raw/laser/pcrs/points.npz {p: (n,3) x, z, y ; debut}
On garde les points au sol (« points levés »), et les sommets de bordures, marches et seuils qui portent une altitude."""
from commun import *
nI, nJ = I1 - I0 + 3, J1 - J0 + 3; L = []
for a in range(1, 10):
    f = LAS + f'pcrs/{a}.npz'
    if not os.path.exists(f): continue
    d = np.load(f)
    for c in ('points', 'limites', 'marches', 'seuils', 'affleurants'):
        if c + '_p' in d.files: q = d[c + '_p']; L.append(q[np.isfinite(q[:, 2]) & (q[:, 2] > -12) & (q[:, 2] < 160)])
p = np.concatenate(L); i = np.floor((p[:, 0] - TX0) / COTE).astype(int) - I0 + 1; j = np.floor((p[:, 1] - TZ0) / COTE).astype(int) - J0 + 1; ok = (i >= 0) & (i < nI) & (j >= 0) & (j < nJ); p = p[ok]; k = (j * nI + i)[ok]
o = np.argsort(k, kind='stable'); p = p[o]; k = k[o]; deb = np.searchsorted(k, np.arange(nI * nJ + 1)); sauve(LAS + 'pcrs/points.npz', p=p, debut=deb); print(len(p), 'points avec altitude')
np.save(LAS + 'pcrs/points_p.npy', p); np.save(LAS + 'pcrs/points_debut.npy', deb)
