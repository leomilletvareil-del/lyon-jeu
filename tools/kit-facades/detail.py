"""Couches de détail des façades (mêmes photos ambientCG CC0 et mêmes réglages que les matériaux communs, tools/rendu/materiaux.py).
   tools/verrou.sh python3 tools/kit-facades/detail.py            -> public/assets/facades/detail.pk ; avec --leger, ensuite : detail_leger.pk
Chaque couche = une image grise 4 x plus large que haute : albédo relatif (128 = moyenne) | normale x | normale y | rugosité.
La couleur vient de la photo de l'immeuble ou de la teinte de la pièce : une seule matière suffit donc pour toute la ville (un seul appel d'affichage par immeuble)."""
import sys, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [R + '/tools/ville', R + '/tools/rendu']
import numpy as np, cv2, paquet
if '--leger' in sys.argv:                                          # version téléphone : les mêmes couches à 256 points, tirées de detail.pk (2 s)
    d = paquet.lit(R + '/public/assets/facades/detail.pk'); m = dict(d['meta'], cote=256); o = {'meta': (m, 'json')}
    for k in range(len(m['couches'])):
        g = d[f'd_{k}']; g = g if isinstance(g, np.ndarray) else cv2.imdecode(np.frombuffer(g, np.uint8), 0); g = g if g.ndim == 2 else g[..., 0]; n = g.shape[0]
        o[f'd_{k}'] = (cv2.imencode('.webp', np.hstack([cv2.resize(g[:, i * n:(i + 1) * n], (256, 256), interpolation=cv2.INTER_AREA) for i in range(4)]), [cv2.IMWRITE_WEBP_QUALITY, 82])[1].tobytes(), 'webp')
    f = R + '/public/assets/facades/detail_leger.pk'; paquet.ecrit(f + '.tmp', o); os.replace(f + '.tmp', f); print(os.path.getsize(f) / 1e6, 'Mo'); sys.exit()
import materiaux as M
N = 1024
# nom, source commune, force de la normale, contraste d'albédo
L = [('enduit', 'enduit', 1.0, 1.0), ('enduit_vieux', 'enduit_vieux', 1.0, 1.2), ('pierre', 'pierre_doree', .9, .8), ('pierre_doree_assise', 'pierre_doree_assise', 1, 1), ('pierre_grise_assise', 'pierre_grise_assise', 1, 1),
     ('moellon', 'moellon', 1, 1), ('beton', 'beton', 1, 1), ('brique', 'brique', 1, 1), ('tuile_canal', 'tuile_canal', 1.2, 1.0), ('tuile_plate', 'tuile_plate', 1.1, 1.0), ('ardoise', 'ardoise', 1, 1), ('zinc', 'zinc', 1, 1),
     ('toit_bitume', 'toit_bitume', 1, .8), ('bois_peint', 'bois_peint', 1, .9), ('metal_peint', 'metal_peint', 1, .9), ('fonte', 'fonte', 1, 1), ('bois', 'bois', 1, 1), ('lames', None, 1, 1)]
CHROMA = dict(tuile_canal=[.82, 1.04, 1.12], tuile_plate=[.85, 1.03, 1.1], brique=[.85, 1.03, 1.1], moellon=[.95, 1, 1.12], pierre=[.96, 1, 1.1], pierre_doree_assise=[.94, 1, 1.15], bois=[.9, 1, 1.15])
def lames():
    """lames de jalousie et de persienne : 8 lames sur 44 cm, inclinées, ombre sous chacune"""
    y = (np.arange(N) + .5) / N * 8 % 1; o = np.repeat(np.where(y < .84, .72 + .5 * y / .84, .22)[:, None], N, 1).astype(np.float32)
    ny = np.repeat(np.where(y < .84, .42, -.2)[:, None], N, 1); g = np.random.default_rng(5); b = cv2.GaussianBlur(g.standard_normal((N, N)).astype(np.float32), (0, 0), 30, sigmaY=.6); b /= b.std()
    o *= 1 + .05 * b; n = np.dstack([np.zeros((N, N)), ny, np.ones((N, N))]); return o, n / np.linalg.norm(n, axis=2, keepdims=True), np.full((N, N), .6, np.float32)
it, meta = {}, []
for k, (nom, src, fn, fc) in enumerate(L):
    if src:
        c, n, r, o, h = M.fabrique(src); l = M.lin(c) @ M.LUM; l = (l / l.mean()) ** fc; d = M.T[src]; t, me, rm = d['t'], d.get('me', 0), d['r']
        l *= .72 + .28 * o
    else: (l, n, r), t, me, rm = lames(), .44, 0, .6
    l = l / l.mean(); n = n.copy(); n[..., :2] *= fn
    u = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    g = np.hstack([u(np.sqrt(np.clip(l, 0, 4)) * .5), u(n[..., 0] * .5 + .5), u(n[..., 1] * .5 + .5), u(r)])   # albédo rangé en racine : 0,5 = moyenne
    it[f'd_{k}'] = (cv2.imencode('.webp', g, [cv2.IMWRITE_WEBP_QUALITY, 78])[1].tobytes(), 'webp')
    meta.append(dict(nom=nom, t=t, me=me, r=round(float(r.mean()), 3), ch=CHROMA.get(nom, [1, 1, 1]))); print(k, nom, len(it[f'd_{k}'][0]) // 1024, 'Ko', flush=True)
os.makedirs(R + '/public/assets/facades', exist_ok=True)
paquet.ecrit(R + '/public/assets/facades/detail.pk', {'meta': (dict(cote=N, couches=meta), 'json'), **it}); print(os.path.getsize(R + '/public/assets/facades/detail.pk') / 1e6, 'Mo')
