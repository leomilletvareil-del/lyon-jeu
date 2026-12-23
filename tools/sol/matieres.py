"""Matières du sol : 16 photos de revêtements (ambientCG, CC0) ramenées à une moyenne neutre ; la couleur vraie vient du plan (teinte lue sur la photo aérienne).
usage : matieres.py telecharge ; tools/verrou.sh python3 tools/sol/matieres.py [--planche]
-> public/assets/rues/sol_haute.pk, sol_legere.pk : meta {noms, table}, <nom>.c couleur (WebP), <nom>.g plans gris côte à côte : normale x | normale y | rugosité | occlusion | hauteur"""
import sys, os, io
import numpy as np, cv2
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [RAC + '/tools/ville', RAC + '/tools/boutiques']
import acg_loin as acg
N = 1024
# source, taille réelle (m), rugosité moyenne, contraste de couleur, part de teinte propre gardée, aplanissement, force de la normale, profondeur du relief (m), tirage aléatoire (0 motif, 1 grain), poids des grandes variations
T = {
 'enrobe':     dict(s='Asphalt015', t=1.35, r=.90, k=.72, h=.35, p=.9, n=1.0, z=.004, a=1, v=.8),
 'asphalte':   dict(s='Asphalt023S', t=1.10, r=.86, k=.60, h=.40, p=.95, n=.75, z=.002, a=1, v=.8),
 'desactive':  dict(s='Gravel034', t=1.15, r=.88, k=.85, h=.75, p=.8, n=1.0, z=.004, a=1, v=.6),
 'beton':      dict(s='Concrete034', t=2.40, r=.84, k=1.0, h=.5, p=.5, n=.8, z=.002, a=1, v=.8),
 'dalles':     dict(s='PavingStones017', t=3.00, r=.74, k=1.0, h=.8, p=.6, n=1.0, z=.006, a=0, v=.6),
 'pave':       dict(s='PavingStones070', t=1.75, r=.72, k=.95, h=.75, p=.5, n=1.15, z=.016, a=0, v=.6),
 'mosaique':   dict(s='PavingStones051', t=2.40, r=.72, k=.95, h=.7, p=.5, n=1.1, z=.012, a=0, v=.6),
 'pave_vieux': dict(s='PavingStones119', t=2.10, r=.68, k=.95, h=.7, p=.5, n=1.2, z=.024, a=0, v=.7),
 'gore':       dict(s='Gravel031', t=1.50, r=.96, k=.85, h=.5, p=.95, n=1.1, z=.003, a=1, v=.9),
 'gravier':    dict(s='Gravel004', t=1.50, r=.92, k=.95, h=.6, p=.7, n=1.2, z=.020, a=1, v=.6),
 'herbe':      dict(s='Grass004', t=1.40, r=.90, k=.95, h=1.0, p=.8, n=1.0, z=.020, a=1, v=1.0),
 'terre':      dict(s='Ground067', t=1.90, r=.95, k=.95, h=.8, p=.7, n=1.2, z=.010, a=1, v=.9),
 'caoutchouc': dict(s='Gravel028', t=.80, r=.92, k=.55, h=.2, p=.9, n=.9, z=.002, a=1, v=.5),
 'bois':       dict(s='Planks006', t=1.40, r=.72, k=.95, h=.8, p=.5, n=1.0, z=.008, a=0, v=.5),
 'bordure':    dict(s='Granite002A', t=.90, r=.72, k=.75, h=.7, p=.6, n=1.0, z=.001, a=1, v=.7, nr='Concrete034'),
 'sous_bois':  dict(s='Ground023', t=1.80, r=.94, k=1.0, h=.95, p=.7, n=1.2, z=.015, a=1, v=.9),
}
Q = ('Color', 'NormalGL', 'Roughness', 'AmbientOcclusion', 'Displacement'); LUM = np.array([.2126, .7152, .0722], np.float32)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055).astype(np.float32)
def flou(a, s):
    p = int(3 * s); b = cv2.copyMakeBorder(a, p, p, p, p, cv2.BORDER_WRAP); f = max(1, int(s / 6)); h, w = b.shape[:2]; b = cv2.resize(b, (w // f, h // f), interpolation=cv2.INTER_AREA) if f > 1 else b; b = cv2.GaussianBlur(b, (0, 0), s / f); b = cv2.resize(b, (w, h), interpolation=cv2.INTER_CUBIC) if f > 1 else b; return b[p:p + a.shape[0], p:p + a.shape[1]]
def lit(i, q, d):
    x = acg.carte(i, q)
    if x is None: return np.full((N, N, 3), d, np.float32)
    x = x[..., ::-1].astype(np.float32) / 255; h, w = x.shape[:2]
    if h * 2 == w: x = np.vstack([x, x])
    elif h != w: m = min(h, w); x = x[:m, :m]
    return cv2.resize(x, (N, N), interpolation=cv2.INTER_AREA)
def fabrique(o):
    c = lin(lit(o['s'], 'Color', .5)); nr = o.get('nr', o['s']); n = lit(nr, 'NormalGL', .5) * 2 - 1; r = lit(nr, 'Roughness', o['r'])[..., 1]; ao = lit(o['s'], 'AmbientOcclusion', 1.)[..., 1]; h = lit(o['s'], 'Displacement', .5)[..., 1]
    L = c @ LUM; c = c * (c.mean((0, 1)) / np.maximum(flou(c, 90), 1e-4)) ** o['p']; m = c.mean((0, 1)); L = np.maximum(c @ LUM, 1e-4); Lm = m @ LUM; q = (np.maximum(c / L[..., None], 1e-3) / (m / Lm)) ** o['h']; q /= np.maximum(q @ LUM, 1e-3)[..., None]; c = np.clip((L / Lm) ** o['k'], 0, 6)[..., None] * q; c /= (c @ LUM).mean(); c = np.clip(c * .22, 0, 1)      # moyenne 0,22 : le shader divise
    n[..., :2] *= o['n']; n /= np.linalg.norm(n, axis=2, keepdims=True); r = np.clip(o['r'] + (r - r.mean()) * .9, .15, 1); lo, hi = np.percentile(h, [.5, 99.5]); h = np.clip((h - lo) / max(hi - lo, 1e-3), 0, 1); return c, np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, r, ao, h])
def webp(a, q, gris=False):
    ok, b = cv2.imencode('.webp', a if gris else a[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q]); return b.tobytes()
if __name__ == '__main__':
    if 'telecharge' in sys.argv:
        for o in T.values(): print(o['s'], [q for q in Q if acg.fichier(o['s'], q)], flush=True)
        sys.exit()
    import paquet
    if '--reprend' in sys.argv:                                              # refait seulement les matières nommées, et allège les autres
        import io; from PIL import Image
        noms = sys.argv[sys.argv.index('--reprend') + 1].split(','); N0 = {k: fabrique(T[k]) for k in noms}
        for f, n, k, qc, qg in (('sol_haute', 1024, 512, 64, 68), ('sol_legere', 512, 256, 66, 68)):
            p = f'{RAC}/public/assets/rues/{f}.pk'; d = paquet.lit(p); tab = d['meta']['table']; D = {}
            for m in T:
                if m in N0:
                    c, g = N0[m]; c8 = np.round(srgb(c) * 255).astype(np.uint8); o = T[m]; tab[m] = [o['t'], o['z'], o['a'], o['v'], *[round(float(v), 4) for v in lin(cv2.resize(c8, (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255).mean((0, 1))]]; D[m + '.c'] = (webp(cv2.resize(c8, (n, n), interpolation=cv2.INTER_AREA), qc), 'webp'); q = np.concatenate([np.round(cv2.resize(x, (k, k), interpolation=cv2.INTER_AREA) * 255).clip(0, 255).astype(np.uint8) for x in g], 1); D[m + '.g'] = (webp(cv2.cvtColor(q, cv2.COLOR_GRAY2BGR), qg, True), 'webp'); print(m, tab[m], len(D[m + '.c'][0]) // 1024, flush=True)
                else:
                    for s_, qq in (('.c', qc), ('.g', qg)):
                        b = d[m + s_]; b = b if isinstance(b, (bytes, bytearray)) else bytes(b); a = cv2.imdecode(np.frombuffer(b, np.uint8), 1); e = webp(a, qq, True); D[m + s_] = (e if len(e) < len(b) else b, 'webp')
            paquet.ecrit(p + '.tmp', {'meta': (dict(cote=n, noms=list(T), table=tab), 'json'), **D}); os.replace(p + '.tmp', p); print(f, os.path.getsize(p) // 1024, 'Ko', flush=True)
        sys.exit()
    H, B, tab, pl = {}, {}, {}, []
    for nom, o in T.items():
        c, g = fabrique(o); c8 = np.round(srgb(c) * 255).astype(np.uint8); m = lin(cv2.resize(c8, (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255).mean((0, 1)); tab[nom] = [o['t'], o['z'], o['a'], o['v'], *[round(float(v), 4) for v in m]]
        for D, n, k, qc, qg in ((H, 1024, 512, 74, 80), (B, 512, 256, 70, 74)):
            D[nom + '.c'] = (webp(cv2.resize(c8, (n, n), interpolation=cv2.INTER_AREA), qc), 'webp'); p = np.concatenate([np.round(cv2.resize(x, (k, k), interpolation=cv2.INTER_AREA) * 255).clip(0, 255).astype(np.uint8) for x in g], 1); D[nom + '.g'] = (webp(cv2.cvtColor(p, cv2.COLOR_GRAY2BGR), qg, True), 'webp')
        pl.append(cv2.resize(c8, (256, 256))); print(nom, o['s'], tab[nom], len(H[nom + '.c'][0]) // 1024, len(H[nom + '.g'][0]) // 1024, 'Ko', flush=True)
    for D, f, n in ((H, 'sol_haute', 1024), (B, 'sol_legere', 512)):
        p = f'{RAC}/public/assets/rues/{f}.pk'; paquet.ecrit(p + '.tmp', {'meta': (dict(cote=n, noms=list(T), table=tab), 'json'), **D}); os.replace(p + '.tmp', p); print(f, os.path.getsize(p) // 1024, 'Ko')
    cv2.imwrite('/tmp/rues/matieres.jpg', np.vstack([np.hstack(pl[i:i + 8]) for i in (0, 8)])[..., ::-1])
