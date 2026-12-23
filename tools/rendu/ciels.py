"""Calcule les cinq ciels du jeu (tools/rendu/ciel.c) et les range dans public/assets/ciel/ciels.pk
   tools/verrou.sh python3 tools/rendu/ciels.py [--essai] [ambiance…]     --essai : petite taille, aperçu seulement   --range : refait seulement le paquet"""
import sys, os, io, json, math, subprocess, numpy as np, cv2
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(D, '..', '..'); sys.path.insert(0, os.path.join(D, '..', 'ville')); TMP = '/home/claude/raw/eq_lumiere/ciel'; os.makedirs(TMP, exist_ok=True)
LAT = 45.76
def soleil(jour, heure):
    """hauteur et azimut (degrés, depuis le nord, sens horaire) à Lyon, heure solaire vraie"""
    dec = math.radians(23.44) * math.sin(2 * math.pi * (jour - 81) / 365.25); la = math.radians(LAT); H = math.radians(15 * (heure - 12))
    h = math.asin(math.sin(la) * math.sin(dec) + math.cos(la) * math.cos(dec) * math.cos(H)); a = math.atan2(-math.cos(dec) * math.sin(H), math.sin(dec) * math.cos(la) - math.cos(dec) * math.sin(la) * math.cos(H))
    return math.degrees(h), math.degrees(a) % 360
J = 240  # 28 août
def S(j, h): e, a = soleil(j, h); return dict(soleil_h=e, soleil_az=a)
A = {
 'matin':       dict(**S(J, 7.55), trouble=3.2, couverture=.30, base=1500, haut=2350, densite=.012, grand=4200, erosion=.45, ox=8000, oz=3000, cirrus=1.5, cirrus_t=9000, cirrus_a=.9, air=1.5, amb_nuage=1.8),
 'apresmidi':   dict(**S(J, 13.55), trouble=2.6, couverture=.335, base=1500, haut=2450, densite=.0115, grand=3300, erosion=.46, ox=12500, oz=26000, cirrus=1.2, cirrus_t=11000, cirrus_a=.3, amb_nuage=2.2, air=1.3),
 'heuredoree':  dict(**S(J, 17.92), trouble=2.2, couverture=.37, base=2100, haut=3400, densite=.016, grand=5600, erosion=.42, ox=5000, oz=33000, cirrus=2.0, air=1.4, cirrus_t=8000, cirrus_a=1.9),
 'nuit':        dict(soleil_h=38, soleil_az=152, nuit=.010, ville=.0042, couverture=.36, base=1500, haut=2600, densite=.02, grand=4200, erosion=.4, ox=41000, oz=12000, cirrus=.25),
 'pluie':       dict(soleil_h=36, soleil_az=205, trouble=2.2, couverture=.70, couche=.55, base=900, haut=2500, densite=.017, grand=4600, erosion=.45, ox=3000, oz=15000, amb_nuage=1.5),
}
if __name__ == '__main__':
    essai = '--essai' in sys.argv; noms = [] if '--range' in sys.argv else [a for a in sys.argv[1:] if a in A] or list(A); W, H = (1024, 256) if essai else (4096, 1024)
    exe = os.path.join(TMP, 'ciel'); subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-o', exe, os.path.join(D, 'ciel.c'), '-lm'], check=True)
    infos = {}
    for n in noms:
        p = os.path.join(TMP, n + '.txt'); open(p, 'w').write('\n'.join(f'{k} {v}' for k, v in {**A[n], 'largeur': W, 'hauteur': H}.items()) + '\n'); f = os.path.join(TMP, n + ('_essai' if essai else '') + '.f32')
        m = json.loads(subprocess.run([exe, p, f], check=True, capture_output=True, text=True).stdout); m |= dict(h=A[n]['soleil_h'], az=A[n]['soleil_az']); json.dump(m, open(f[:-4] + '.json', 'w')); infos[n] = m; print(n, m, flush=True)
        c = np.fromfile(f, np.float32).reshape(H, W, 3); k = 1 / max(np.mean(m['Eciel']) + np.mean(m['Esoleil']) * m['soleil'][1], 1e-5) * 3.0; x = c * k; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)
        cv2.imwrite(os.path.join(TMP, n + '.jpg'), (np.clip(x, 0, 1) ** (1 / 2.2) * 255)[..., ::-1].astype(np.uint8), [1, 90])
    if not essai: # rangement : 8 bits par canal, racine 2.2 d'une échelle propre à chaque ciel (« max »)
        import paquet
        it = {}; meta = {}
        for n in A:
            f = os.path.join(TMP, n + '.f32')
            if not os.path.exists(f): continue
            c = np.fromfile(f, np.float32).reshape(1024, 4096, 3); m = json.load(open(f[:-4] + '.json')); mx = float(np.percentile(c.max(2)[::4, ::4], 99.6)) * 1.15; m['max'] = mx; meta[n] = m
            u = np.clip(np.clip(c / mx, 0, 1) ** (1 / 2.2) * 255 + np.random.default_rng(1).uniform(0, 1, c.shape), 0, 255).astype(np.uint8)
            b = io.BytesIO(); Image.fromarray(u).save(b, 'WEBP', quality=97, method=6, use_sharp_yuv=True); it[n] = (b.getvalue(), 'webp'); print(n, len(it[n][0]) // 1024, 'Ko')
        paquet.ecrit(os.path.join(RAC, 'public', 'assets', 'ciel', 'ciels.pk'), {'meta': (meta, 'json')} | it)
