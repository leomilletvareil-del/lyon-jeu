"""Aperçu instantané des armes (rendu logiciel, sans Blender ni navigateur) : formes, proportions, matières.
  python3 tools/armes/vite.py sortie.jpg pistolet,revolver [--vues gauche,troisq,droite] [--l 900] [--col 2]"""
import sys, os, numpy as np, numba as nb, cv2
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'vehicules')); import glb
MATS = ['bruni', 'acier', 'poly', 'lisse', 'gomme', 'bois', 'laiton', 'alu', 'peint', 'cuir', 'optique', 'lueur', 'tissu', 'verre', 'papier', 'marque']
C = np.array([(.10, .11, .13), (.62, .61, .59), (.055, .055, .058), (.085, .085, .092), (.04, .04, .042), (.34, .15, .06), (.80, .56, .26), (.18, .185, .20), (.17, .18, .14), (.13, .08, .05), (.10, .05, .16), (.9, .2, .1), (.55, .48, .38), (.08, .20, .11), (.72, .66, .52), (.75, .75, .72)], np.float32); ME = np.array([1, 1, 0, 0, 0, 0, 1, .8, 0, 0, .6, 0, 0, 0, 0, 0], np.float32); RU = np.array([.36, .3, .6, .45, .85, .35, .26, .42, .45, .65, .05, .4, .95, .06, .85, .6], np.float32)
@nb.njit(fastmath=True)
def trace(P, N, F, mat, W, H, zb, nb_, mb):
    for t in range(len(F)):
        a, b, c = F[t]; x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if d >= -1e-9: continue
        for y in range(max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for x in range(max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / d; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / d
                if u < 0 or v < 0 or u + v > 1: continue
                z = z0 + u * (z1 - z0) + v * (z2 - z0)
                if z < zb[y, x]: zb[y, x] = z; mb[y, x] = mat[t]; nb_[y, x] = N[a] * (1 - u - v) + N[b] * u + N[c] * v
def studio(r, ru):
    """réflexion d'un studio : grande boîte à lumière en haut, bande latérale, sol sombre"""
    y = r[..., 1]; s = .06 + .10 * (y * .5 + .5); g = np.clip(.10 + ru * .55, .1, .7); b = lambda c, w: 1 / (1 + np.exp(-(c - w) / (g * .16 + .01))); s = s + 1.6 * b(y, .62) * (1 - ru * .55); s = s + .75 * b(r @ np.array([.55, .25, -.80]), .80) * (1 - ru * .5) + .55 * b(r @ np.array([-.8, .1, .6]), .82) * (1 - ru * .5); return s
def rend(L, vue, W, H):
    k = 2; W, H = W * k, H * k; q = {'gauche': (1, .08, 0), 'droite': (-1, .08, 0), 'troisq': (.72, .38, .72), 'arriere': (.62, .45, -.78), 'dessus': (.05, 1, .02), 'troisqd': (-.72, .38, .72), 'face': (.05, .12, 1)}[vue]; z = np.array(q, float); z /= np.linalg.norm(z); x = np.cross([0, 1, 0], z); x /= np.linalg.norm(x); y = np.cross(z, x); R = np.stack([x, y, z])
    A = np.concatenate([m.P for m in L]) @ R.T; lo, hi = A.min(0), A.max(0); s = min(W * .92 / (hi[0] - lo[0]), H * .90 / (hi[1] - lo[1])); c = (lo + hi) / 2; zb = np.full((H, W), 1e9, np.float32); nn = np.zeros((H, W, 3), np.float32); mb = np.full((H, W), -1, np.int32)
    for m in L: Q = (m.P @ R.T - c) * s; S = np.column_stack([Q[:, 0] + W / 2, H / 2 - Q[:, 1], -Q[:, 2]]).astype(np.float32); trace(S, (m.N @ R.T).astype(np.float32), m.F, m.C[m.F[:, 0]].astype(np.int32), W, H, zb, nn, mb)
    ok = mb >= 0; n = nn / np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-6); v = np.array([0, 0, 1.]); r = 2 * n[..., 2:3] * n - v; col, me, ru = C[mb], ME[mb][..., None], RU[mb]; dif = np.clip(n @ np.array([.35, .8, .45]), 0, 1) * .9 + .30 + .15 * n[..., 1]
    # ombre des creux d'après la profondeur
    zz = np.where(ok, zb, np.nan); f = cv2.blur(np.where(ok, zb, 0).astype(np.float32), (31, 31)) / np.maximum(cv2.blur(ok.astype(np.float32), (31, 31)), 1e-3); ao = np.clip(1 - np.clip((zb - f) / s, 0, None) * 45, .35, 1)[..., None]
    st = studio(r, ru)[..., None]; fr = .04 + .96 * (1 - np.clip(n[..., 2:3], 0, 1)) ** 5 * (1 - ru[..., None] * .8); im = col * (dif[..., None] * (1 - me * .85) + st * me * 1.5) + (1 - me) * fr * st * 1.3; im = im * ao; im = np.where(ok[..., None], im, np.array([.42, .45, .50])); im = np.clip(im / (1 + im * .35) * 1.25, 0, 1) ** (1 / 2.2); return cv2.resize((im * 255).astype(np.uint8), (W // k, H // k), interpolation=cv2.INTER_AREA)
def charge(nom):
    import json, struct
    L, _, j = glb.lire('/home/claude/raw/eq_armes/atelier/' + nom + '.glb'); d = open('/home/claude/raw/eq_armes/atelier/' + nom + '.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; b = d[20 + n + 8:]
    for m, me in zip(L, j['meshes']): a = j['accessors'][me['primitives'][0]['attributes']['_MAT']]; v = j['bufferViews'][a['bufferView']]; m.C = np.frombuffer(b, np.uint8, a['count'] * 4, v['byteOffset']).reshape(-1, 4)[:, 0]
    return L
if __name__ == '__main__':
    o = lambda k, d: sys.argv[sys.argv.index('--' + k) + 1] if '--' + k in sys.argv else d; W = int(o('l', 900)); vues = o('vues', 'gauche,troisqd').split(','); col = int(o('col', len(vues))); T = []
    for nom in sys.argv[2].split(','):
        L = charge(nom)
        for v in vues: im = rend(L, v, W, int(W * .56)); cv2.putText(im, nom + ' ' + v, (8, 20), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 1, cv2.LINE_AA); T.append(im)
    while len(T) % col: T.append(np.zeros_like(T[0]))
    k = np.concatenate([np.concatenate(T[i:i + col], 1) for i in range(0, len(T), col)]); cv2.imwrite(sys.argv[1], k[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
