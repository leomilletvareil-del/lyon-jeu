"""Sol lointain : relief simplifié par secteur, teinté par la photo aérienne 2018 réduite à 1,6 m par pixel et floutée -> public/ville/sol/lointain.pk"""
import cv2, sys
from commun import *
import paquet, pythoncdt as cdt
R = Relief(); h = R.h.astype(np.float32) * .01; p = R.p; hp = np.where(p > -32768, p * .01, h).astype(np.float32); del h
im = cv2.imread(EQ + 'ortho_25.jpg'); im = cv2.resize(im, (1520, 1920), interpolation=cv2.INTER_AREA); im = cv2.GaussianBlur(im, (0, 0), .9)
import pickle
eau = next(g for c, m, g in pickle.load(open(EQ + 'classes.pkl', 'rb'))['classes'] if c == 'eau'); me = masque(eau.buffer(1), 1.6, X0 + .8, Z0 + .8, 1520, 1920)
im[me > 0] = (62, 66, 52)                                                  # sous l'eau : fond sombre
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)[:, :, None].astype(np.float32); im = np.clip(im * .82 + g * .18, 0, 255).astype(np.uint8)     # un peu moins saturé
ok, w = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 72]); it, meta = {}, {}
for I in range(5):
    for J in range(6):
        x0, z0 = X0 + I * 512, Z0 + J * 512; x1, z1 = min(x0 + 512, X1), min(z0 + 512, Z1)
        if x1 <= x0 or z1 <= z0: continue
        gx, gz = np.meshgrid(np.arange(x0, x1 + 1, 4), np.arange(z0, z1 + 1, 4)); i, j = (gx - X0) // 2, (gz - Z0) // 2; y = hp[j, i]; L = np.abs(cv2.Laplacian(y, cv2.CV_32F))
        r = lambda n: (((gx - x0) % n == 0) & ((gz - z0) % n == 0)); b = (gx == x0) | (gx == x1) | (gz == z0) | (gz == z1); k = r(32) | (r(16) & (L > .5)) | (r(8) & (L > 1.2)) | (L > 2.6) | (b & r(16))
        P = np.stack([gx[k] - x0, gz[k] - z0], 1).astype(np.float64); Y = y[k]; t = cdt.Triangulation(cdt.VertexInsertionOrder.AUTO, cdt.IntersectingConstraintEdges.TRY_RESOLVE, 1e-3); t.insert_vertices(np.ascontiguousarray(P)); t.erase_super_triangle()
        ta = t.triangles_array(); T = np.array(ta['vertices'] if ta.dtype.names else ta.view(np.uint32).reshape(len(ta), -1)[:, :3]).astype(np.int64)
        s = (P[T[:, 1], 0] - P[T[:, 0], 0]) * (P[T[:, 2], 1] - P[T[:, 0], 1]) - (P[T[:, 2], 0] - P[T[:, 0], 0]) * (P[T[:, 1], 1] - P[T[:, 0], 1]); T = T[np.abs(s) > 1e-6]; s = s[np.abs(s) > 1e-6]; T[s > 0] = T[s > 0][:, [0, 2, 1]]
        q = np.stack([P[:, 0], np.round((Y + 20) * 100), P[:, 1]], 1).astype(np.uint16).tobytes(); q += b'\0' * (-len(q) % 4) + T.astype(np.uint16).tobytes(); it[f'{I}_{J}'] = (q, 'bin.gz'); meta[f'{I}_{J}'] = [len(P), T.size]
paquet.ecrit(RAC + '/public/ville/sol/lointain.pk', {'meta': (meta, 'json'), 'photo': (w.tobytes(), 'webp'), **it}); print(sum(m[1] for m in meta.values()) // 3, 'triangles', len(w) // 1024, 'Ko photo', os.path.getsize(RAC + '/public/ville/sol/lointain.pk') // 1024, 'Ko')
