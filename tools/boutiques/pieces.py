"""Range les intérieurs rendus dans public/assets/boutiques/vitrines.pk. Chaque pièce est coupée en deux calques, pour que le nuanceur n'ait jamais à deviner ce qui est caché :
   <nom>.c  objets proches de la glace (couleur, débordée autour des silhouettes)    <nom>.p  leur profondeur (gris sans perte, 0 à 2,72 m, débordée elle aussi ; blanc = rien)
   <nom>.f  le fond sans eux (murs, sol, plafond, meubles lointains ; trous rebouchés)  <nom>.m  silhouette des objets proches (distance au bord, 128 = bord)
   python3 tools/boutiques/pieces.py [qualité] [--planche /tmp/x.jpg]"""
import os, sys, json, cv2, numpy as np
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); from paquet import ecrit
S = '/home/claude/raw/eq_boutiques/interieurs/'; PROF, ZF, ZP = 6.5, 2.6, 2.72
ORDRE = 'boulangerie boucherie fromager fleuriste librairie mode_femme mode_homme mode_vive chaussures_ opticien bijoutier pharmacie coiffeur cafe bouchon restaurant pizzeria asiatique rapide bar banque agence_immo bureau superette primeur tabac antiquaire galerie deco caviste chocolatier cosmetique vide_ allee hotel musique jouets atelier_'.split()
def boite(w, h, fond):
    """profondeur de la pièce vide (murs, sol, plafond, fond) derrière chaque pixel"""
    X = np.abs((np.arange(w) + .5) / w - .5) * 5; Z = (.5 - (np.arange(h) + .5) / h) * 3.203; X, Z = np.meshgrid(X, Z); y = np.full((h, w), fond, np.float32)
    y = np.minimum(y, 5 * 2.5 / np.maximum(X, 1e-4) - 5); y = np.where(Z < -1e-4, np.minimum(y, 5 * 1.6015 / np.maximum(-Z, 1e-4) - 5), y); return np.where(Z > 1e-4, np.minimum(y, 5 * 1.5985 / np.maximum(Z, 1e-4) - 5), y)
def calques(a, w=1024, h=656, couloir=False):
    """image RVB + profondeur -> (objets, profondeur, fond, silhouette, profondeur du mur du fond)"""
    if couloir: a = cv2.resize(a[:, int(a.shape[1] * .27):int(a.shape[1] * .73)], (a.shape[1], a.shape[0])); a[..., :3] = (255 * (a[..., :3] / 255.) ** (1.7 if a[..., :3].mean() > 150 else 1.)).astype(np.uint8)   # couloir de 2,5 m : il prend toute la largeur
    c = cv2.resize(a[..., :3], (w, h), interpolation=cv2.INTER_AREA if a.shape[1] > w else cv2.INTER_LINEAR); d = cv2.resize(a[..., 3], (w, h), interpolation=cv2.INTER_NEAREST).astype(np.float32) / 255 * PROF; ds = cv2.bilateralFilter(d, 9, .09, 3); fo = float(np.clip(np.percentile(d[h // 4:h // 2, w // 3:w * 2 // 3], 90), 3.6, PROF)); b = boite(w, h, fo)
    m = ((d < b - .13) & (d < ZF)).astype(np.uint8) * (not couloir); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)); n, L, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8); m = np.isin(L, [k for k in range(1, n) if st[k, 4] > 90]).astype(np.uint8)
    # fond : on retire les objets proches et on rebouche avec ce qui les entoure
    q = 2; ms = cv2.dilate(cv2.resize(m, (w // q, h // q), interpolation=cv2.INTER_NEAREST), np.ones((5, 5), np.uint8)); cs = cv2.resize(c, (w // q, h // q), interpolation=cv2.INTER_AREA); f = cv2.inpaint(cs, ms, 4, cv2.INPAINT_TELEA) if ms.any() else cs; g = cv2.GaussianBlur(f, (0, 0), 5); k = cv2.GaussianBlur(ms.astype(np.float32), (0, 0), 2.5)[..., None]; f = (f * (1 - k) + g * k + .5).astype(np.uint8)
    # objets : couleur et profondeur débordent de 14 pixels hors de la silhouette, pour qu'un point pris entre deux pixels reste juste
    cc, dd, mm = c.copy(), np.where(m > 0, ds, 0), m.copy(); er = cv2.erode(m, np.ones((3, 3), np.uint8)); cc[(m > 0) & (er == 0)] = 0; mc = er.copy()
    def deborde(im, masque, tours):
        im = im.astype(np.float32); masque = masque.astype(np.float32)
        for _ in range(tours):
            s = cv2.blur(masque, (3, 3)); v = cv2.blur(im * (masque[..., None] if im.ndim == 3 else masque), (3, 3)); neuf = (masque == 0) & (s > 1e-4); im[neuf] = (v / np.maximum(s, 1e-6)[..., None] if im.ndim == 3 else v / np.maximum(s, 1e-6))[neuf]; masque[neuf] = 1
        return im, masque
    cc, mc = deborde(cc, mc, 16); dd, md = deborde(dd, mm, 14); cc[mc == 0] = cc[mc > 0].mean(0) if (mc > 0).any() else 0; cc = np.clip(cc + .5, 0, 255).astype(np.uint8); dd = np.where(md > 0, np.clip(dd, .02, ZP * .985), ZP)
    si = np.clip(cv2.distanceTransform(m, cv2.DIST_L2, 5), 0, 60) - np.clip(cv2.distanceTransform(1 - m, cv2.DIST_L2, 5), 0, 60); si = np.clip(128 + (np.nan_to_num(si) - np.sign(si) * .5) * 12, 0, 255).astype(np.uint8); return cc, np.clip(dd / ZP * 255 + .5, 0, 255).astype(np.uint8), f, si, fo
if __name__ == '__main__':
    o, noms, fonds, pl = {}, [], [], []; args = [a for a in sys.argv[1:] if not a.startswith('--')]; q = int(args[0]) if args and args[0].isdigit() else 76; web = lambda im, q: (cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes(), 'webp'); gris = lambda d, q: web(cv2.merge([d, d, d]), q)
    for n in ORDRE:
        p = next((S + n + e + '.png' for e in ('', '_b') if os.path.exists(S + n + e + '.png')), None)
        if not p: print('manque', n); continue
        c, d, f, m, fo = calques(cv2.imread(p, -1), couloir=n == 'allee'); noms.append(n); fonds.append(round(fo, 3)); o[n + '.c'] = web(c, q); o[n + '.p'] = (cv2.imencode('.webp', cv2.merge([d, d, d]), [cv2.IMWRITE_WEBP_QUALITY, 101])[1].tobytes(), 'webp'); o[n + '.f'] = web(f, q); o[n + '.m'] = gris(cv2.resize(m, (512, 328), interpolation=cv2.INTER_AREA), 90)
        if '--planche' in sys.argv: r = lambda i: cv2.resize(i, (320, 205), interpolation=cv2.INTER_AREA); pl.append(np.hstack([r(c), r(cv2.merge([d] * 3)), r(f), r(cv2.merge([m] * 3))]))
    F = RAC + '/public/assets/boutiques/vitrines.pk'; ecrit(F + '.tmp', dict(meta=(dict(v=2, noms=noms, l=1024, h=656, fonds=fonds, panneaux=[json.load(open(S + n + '.json')) if os.path.exists(S + n + '.json') else [] for n in noms]), 'json'), **o)); os.replace(F + '.tmp', F if '--essai' not in sys.argv else '/tmp/interieurs.pk'); c = {k: sum(len(v[0]) for n, v in o.items() if n.endswith(k)) // 1000 for k in ('.c', '.p', '.f', '.m')}; print(len(noms), 'pièces', c, 'ko')
    if pl: cv2.imwrite(sys.argv[sys.argv.index('--planche') + 1], np.vstack([np.hstack(pl[i:i + 2]) if len(pl[i:i + 2]) == 2 else np.hstack([pl[i], pl[i] * 0]) for i in range(0, len(pl), 2)]))
