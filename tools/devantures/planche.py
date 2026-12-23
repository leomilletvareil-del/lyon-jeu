"""Planche « photo de rue redressée / jeu » : la même façade, à la même échelle, l'une au-dessus de l'autre.
  python3 tools/devantures/planche.py commande I,J cle1+cle2 …      -> écrit la demande d'images (lab/boutiques.js, vues de face) pour tools/ferme/images.sh
  python3 tools/devantures/planche.py compose I,J cle1+cle2 dossier_des_images sortie.jpg"""
import json, time
from habille import *
RECUL, FOV, T = 9.5, 48., (1600, 600)
def vue(f):
    m = f['L'] / 2; x, z = f['o'][0] + f['d'][0] * m, f['o'][1] + f['d'][1] * m; return x + f['n'][0] * RECUL, z + f['n'][1] * RECUL, x, z
def nom(c): return c.replace('/', '_').lower()
def trouve(I, J, cles): F = {f"{b['id']}/{f['k']}": f for b in fiche(I, J) for f in b['fa']}; return [(c, F[c]) for c in cles]
if __name__ == '__main__':
    a = sys.argv[1:]; I, J = map(int, a[1].split(',')); L = trouve(I, J, a[2].split('+'))
    if a[0] == 'commande':
        V = [f"{nom(c)},{vue(f)[0]:.2f},2.6,{vue(f)[1]:.2f},{vue(f)[2]:.2f},2.7,{vue(f)[3]:.2f},{FOV:.0f}" for c, f in L]; print(json.dumps([dict(page='lab/boutiques.js', t=f'{T[0]}x{T[1]}', p=f"vues={';'.join(V[i:i + 4])}", amb='matin') for i in range(0, len(V), 4)]))
    else:
        X = photos(I, J); out = []; ppm = T[1] / 2 / math.tan(math.radians(FOV / 2)) / RECUL
        for c, f in L:
            r = deballe(X[c]); k = 40 / r['ppm']; A = cv2.resize(r['net'], None, fx=k, fy=k, interpolation=cv2.INTER_AREA); g = cv2.imread(f"{a[3]}/{nom(c)}.jpg"); s = float(np.mean(f['s'])); y = s + 2.7
            if g is None: B = np.full_like(A, 128)
            else: x0, y0 = T[0] / 2 - (f['L'] / 2 + .4) * ppm, T[1] / 2 - (r['y1'] - y) * ppm; h, l = A.shape[:2]; q = ppm / 40; B = cv2.warpAffine(g, np.float32([[q, 0, x0], [0, q, y0]]), (l, h), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP, borderValue=(128, 128, 128))
            t = np.full((22, A.shape[1], 3), 30, np.uint8); cv2.putText(t, f"{f['rue']} {c}   photo de {time.strftime('%m/%Y', time.gmtime(r['date']))} (haut), jeu (bas)", (6, 15), 0, .42, (255, 255, 255), 1, cv2.LINE_AA); out.append(np.concatenate([t, A, B], 0))
        w = max(z.shape[1] for z in out); cv2.imwrite(a[4], np.concatenate([cv2.copyMakeBorder(z, 0, 8, 0, w - z.shape[1], cv2.BORDER_CONSTANT) for z in out], 0), [1, 88])
