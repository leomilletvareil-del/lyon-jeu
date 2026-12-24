"""Terre ferme plus basse que le fleuve (trémies, quais bas, autoroute sous l'échangeur de Perrache) : sans cette liste, le jeu, qui reconnaît l'eau à sa hauteur, y noie les voitures.
usage : sec.py     -> public/ville/relief/sec.json : { x0, z0, pas: 2, lignes: [[j, i0, i1], …] } cases x0 + 2 i, z0 + 2 j, de i0 à i1 compris"""
import cv2, shapely, eaux, paquet
from scipy import ndimage as ndi
from commun import *
X0, Z0 = GX0, GZ0; N, M = (NX - 1) // 2 + 1, (NZ - 1) // 2 + 1
if __name__ == '__main__':
    h = np.full((M, N), 1e3, np.float32)
    for I, J in fins():
        d = paquet.lit(RAC + f'/public/ville/relief/r_{I}_{J}.pk'); ox, oz = origine(I, J); a, b = (ox - X0) // 2, (oz - Z0) // 2; h[b:b + 257, a:a + 257] = np.frombuffer(d['h'], np.int16).reshape(257, 257) * .01
    eau = masque(shapely.union_all([g for n, t, y, g in eaux.lit()]), X0, Z0, N, M, 2) > 0; bas = (h < -5.5) & ~eau; loin = ndi.distance_transform_edt(~eau) * 2                 # distance à l'eau, en mètres
    lab, n = ndi.label(bas, np.ones((3, 3))); i = np.arange(1, n + 1); aire = ndi.sum_labels(bas, lab, i) * 4; d = ndi.maximum(loin, lab, i); garde = np.r_[False, (aire > 40) & (d > 5)]      # pas les liserés de berge
    s = garde[lab]; L = []
    for j in np.nonzero(s.any(1))[0]:
        k = np.nonzero(s[j])[0]; c = np.nonzero(np.diff(k) > 1)[0]
        for a, b in zip(np.r_[k[0], k[c + 1]], np.r_[k[c], k[-1]]): L.append([int(j), int(a), int(b)])
    f = RAC + '/public/ville/relief/sec.json'; ecrit_json(f, dict(x0=X0, z0=Z0, pas=2, niveau=-5.55, lignes=L)); q = [(round(a), (round(X0 + 2 * x), round(Z0 + 2 * z))) for a, (z, x) in sorted(zip(aire[garde[1:]], np.array(ndi.center_of_mass(bas, lab, i[garde[1:]]))), key=lambda t: -t[0])]
    print(int(s.sum()) * 4, 'm2 à sec sous le niveau du fleuve,', len(q), 'endroits,', len(L), 'lignes,', os.path.getsize(f) // 1024, 'Ko ; les plus grands (m2, centre) :', q[:14])
