"""Fond lointain de toute la ville : relief simplifié, photo aérienne 2023 réduite, eau.   usage : loin.py eaux | ville | blocs [A_B …]
-> public/ville/sol/eaux.json      contours de l'eau (équipe LASER) élargis de 3 m sous les rives : [{type, y, contour, trous}]
   public/ville/sol/loin.pk        toute la ville et ses abords, photo à 6 m par pixel
   public/ville/sol/loin_A_B.pk    blocs de 2 048 m (4 x 4 secteurs), photo à 2 m par pixel, relief à 1 m près
   paquet : meta {x0, z0, cote_x, cote_z, n, ni, y0, ys}, p uint16 (n, 3) (x, z en 1/65535 du bloc ; y), i uint16 ou uint32, photo webp (réflectance vraie, sRGB)"""
import sys, os, json, glob, io, time
import numpy as np, cv2, shapely, pythoncdt as cdt
from shapely.geometry import Polygon
from PIL import Image
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), RAC + '/tools/ville']; import paquet, ortho5
from plan import polys, U
R = RAC + '/public/ville/'; TX0, TZ0 = -1280, -2176
def polygones(marge=0.):
    o = []
    for e in json.load(open(R + 'relief/eaux.json')):
        p = Polygon(e['contour'], [t for t in e.get('trous') or [] if len(t) > 2]).buffer(0)
        if p.area < 400 and e['genre'] == 'bassin': continue
        o.append((e, p.buffer(marge) if marge else p))
    return o
def eaux():
    G = {}
    for e, p in polygones(3.): t = {'saone': 'saone', 'rhone': 'rhone', 'port': 'rhone'}.get(e['genre'], 'lac'); G.setdefault((t, e['y']), []).append(p)
    o = []
    for (t, y), l in G.items():
        for q in polys(shapely.simplify(U(l), .4)):
            r = lambda c: [[round(float(a), 1), round(float(b), 1)] for a, b in c.coords[:-1]]; o.append(dict(type=t, y=y, contour=r(q.exterior), trous=[r(i) for i in q.interiors if Polygon(i).area > 12]))
    f = R + 'sol/eaux.json'; json.dump(o, open(f + '.tmp', 'w'), separators=(',', ':')); os.replace(f + '.tmp', f); print('eaux', len(o), os.path.getsize(f) // 1024, 'Ko')
class Sol:
    """relief publié : secteurs à 2 m, sinon fond à 16 m"""
    def __init__(s): d = paquet.lit(R + 'relief/loin.pk'); m = s.m = d['meta']; s.h = np.frombuffer(d['h'], np.int16).reshape(m['nz'], m['nx']) * float(m['ech'])
    def grille(s, x0, z0, nx, nz, pas):
        """altitudes aux nœuds x0 + i * pas ; les secteurs fins passent devant"""
        gx, gz = np.meshgrid(x0 + pas * np.arange(nx, dtype=float), z0 + pas * np.arange(nz, dtype=float)); m = s.m; o = cv2.remap(s.h.astype(np.float32), ((gx - m['x0']) / m['pas']).astype(np.float32), ((gz - m['z0']) / m['pas']).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        for I in range(int((x0 - TX0) // 512), int((x0 + nx * pas - TX0) // 512) + 1):
            for J in range(int((z0 - TZ0) // 512), int((z0 + nz * pas - TZ0) // 512) + 1):
                f = f'{R}relief/r_{I}_{J}.pk'
                if not os.path.exists(f): continue
                d = paquet.lit(f); q = d['meta']; h = np.frombuffer(d['h'], np.int16).reshape(q['n'], q['n']) * float(q['ech']); X, Z = TX0 + I * 512, TZ0 + J * 512; k = (gx >= X) & (gx <= X + 512) & (gz >= Z) & (gz <= Z + 512); i = ((gx[k] - X) / q['pas']).round().astype(int); j = ((gz[k] - Z) / q['pas']).round().astype(int); o[k] = h[j, i]
        return o
def photo(x0, z0, x1, z1, l):
    a = ortho5.large(x0, z0, x1, z1, l)
    if a is None: raise SystemExit('photo refusée')
    s = a.astype(np.float32); s = (s / 255) ** 2.2 * .66; g = s @ np.array([.07, .72, .21], np.float32); s = g[..., None] + (s - g[..., None]) * .90; h, w = a.shape[:2]
    for e, p in polygones(1.5):
        for q in polys(p.intersection(shapely.box(x0, z0, x1, z1))): cv2.fillPoly(s, [np.round((np.asarray(r.coords) - [x0, z0]) * [w / (x1 - x0), h / (z1 - z0)] * 16).astype(np.int32) for r in [q.exterior, *q.interiors]], (.020, .032, .024), cv2.LINE_AA, 4)
    return np.clip(np.where(s <= .0031308, s * 12.92, 1.055 * np.maximum(s, 1e-6) ** (1 / 2.4) - .055) * 255, 0, 255).astype(np.uint8)
def bloc(S, x0, z0, cx, cz, base, tol, l, f, q):
    pas = 8 if base <= 64 else 32; nx, nz = cx // pas + 1, cz // pas + 1; h = S.grille(x0, z0, nx, nz, pas); I, J = np.meshgrid(np.arange(nx), np.arange(nz)); k = (I % (base // pas) == 0) & (J % (base // pas) == 0); s = base // pas
    k |= ((I == 0) | (I == nx - 1)) & (J % max(1, s // 2) == 0) | ((J == 0) | (J == nz - 1)) & (I % max(1, s // 2) == 0); s //= 2; t = tol
    while s >= 1:                                                            # chaque niveau ajoute les points que le précédent rate
        p = np.pad(h, s, mode='edge'); c = slice(s, -s); v = np.maximum(np.abs(h - (p[c, :-2 * s] + p[c, 2 * s:]) / 2), np.abs(h - (p[:-2 * s, c] + p[2 * s:, c]) / 2)); k |= (v > t) & (I % s == 0) & (J % s == 0); s //= 2; t *= 1.5
    P = np.stack([I[k] * pas, J[k] * pas], 1).astype(float); y = h[k]; t = cdt.Triangulation(cdt.VertexInsertionOrder.AUTO, cdt.IntersectingConstraintEdges.TRY_RESOLVE, 1e-3); t.insert_vertices(np.ascontiguousarray(P)); t.erase_super_triangle(); ta = t.triangles_array(); T = np.array(ta['vertices'] if ta.dtype.names else ta.view(np.uint32).reshape(len(ta), -1)[:, :3]).astype(np.int64)
    a = (P[T[:, 1], 0] - P[T[:, 0], 0]) * (P[T[:, 2], 1] - P[T[:, 0], 1]) - (P[T[:, 2], 0] - P[T[:, 0], 0]) * (P[T[:, 1], 1] - P[T[:, 0], 1]); T = T[np.abs(a) > 1e-6]; a = a[np.abs(a) > 1e-6]; T[a > 0] = T[a > 0][:, [0, 2, 1]]
    for e, p in polygones(-2.):                                              # le lit descend sous l'eau
        if p.is_empty or not p.intersects(shapely.box(x0, z0, x0 + cx, z0 + cz)): continue
        shapely.prepare(p); m = shapely.contains_xy(p, P[:, 0] + x0, P[:, 1] + z0); y[m] = np.minimum(y[m], e['y'] - 3)
    y0 = float(y.min()); ys = max((float(y.max()) - y0) / 65535, 1e-4); im = photo(x0, z0, x0 + cx, z0 + cz, l); b = io.BytesIO(); Image.fromarray(im[..., ::-1]).save(b, 'WEBP', quality=q, method=6); n = len(P)
    paquet.ecrit(f + '.tmp', {'meta': (dict(x0=x0, z0=z0, cx=cx, cz=cz, n=n, ni=int(T.size), y0=y0, ys=ys), 'json'), 'p': (np.stack([P[:, 0] / cx * 65535, P[:, 1] / cz * 65535, (y - y0) / ys], 1).round().astype(np.uint16), 'bin.gz'), 'i': (T.astype(np.uint16 if n < 65536 else np.uint32), 'bin.gz'), 'photo': (b.getvalue(), 'webp')}); os.replace(f + '.tmp', f); print(os.path.basename(f), n, 'points', T.size // 3, 'triangles, photo', im.shape, len(b.getvalue()) // 1024, 'Ko, total', os.path.getsize(f) // 1024, 'Ko', flush=True)
if __name__ == '__main__':
    q = sys.argv[1]
    if q == 'eaux': eaux()
    elif q == 'ville': bloc(Sol(), -6144, -7168, 12800, 14336, 256, 3.0, 2050, R + 'sol/loin.pk', 66)
    else:
        S = Sol(); L = [tuple(map(int, a.split('_'))) for a in sys.argv[2:]] or sorted({(I // 4, J // 4) for I, J in json.load(open('/home/claude/raw/eq_rues/src/secteurs.json'))}, key=lambda k: np.hypot(TX0 + k[0] * 2048 + 1024, TZ0 + k[1] * 2048 + 1524))
        for A, B in L:
            f = f'{R}sol/loin_{A}_{B}.pk'
            if not os.path.exists(f) or len(sys.argv) > 2: bloc(S, TX0 + A * 2048, TZ0 + B * 2048, 2048, 2048, 64, .7, 1022, f, 58)
