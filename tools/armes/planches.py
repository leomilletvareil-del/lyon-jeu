"""Assemble les simulations (simule.py) en planches pour R.particules.planche -> public/assets/armes/effets.pk
  python3 tools/armes/planches.py [--apercu /tmp/x.jpg]
a = droite, haut, dos, opacité ; b (demi-taille) = gauche, bas, face, émission."""
import sys, os, io, glob, json, numpy as np, cv2
from PIL import Image
RAC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); sys.path.insert(0, os.path.join(RAC, 'tools/ville')); import paquet
SIM = '/home/claude/raw/eq_armes/sim/'; T = 1024
def lit(nom):
    d = SIM + nom; d = d if len(glob.glob(d + '/i*.npy')) > 8 else d + '_essai'; return [np.load(f).astype(np.float32)[::-1] for f in sorted(glob.glob(d + '/i*.npy'))]
def carre(o, larg=1., haut=1., bas=0.):
    """recadre (part de la largeur, de la hauteur, départ du bas) et remet au carré"""
    H, W = o.shape[:2]; w, h = int(W * larg), int(H * haut); y1 = H - int(H * bas); q = o[max(0, y1 - h):y1, (W - w) // 2:(W + w) // 2]; n = max(q.shape[:2]); r = np.zeros((n, n, 8), np.float32); r[n - q.shape[0]:, (n - q.shape[1]) // 2:(n - q.shape[1]) // 2 + q.shape[1]] = q; return r
def planche(F, cols, lignes, kE=1., gam=1.):
    n = T // cols; A, B = np.zeros((T, T, 4), np.float32), np.zeros((T, T, 4), np.float32); y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1; bord = np.clip((1 - np.maximum(np.abs(x), np.abs(y))) / .10, 0, 1)[..., None]
    for k, o in enumerate(F[:cols * lignes]):
        o = cv2.resize(o, (n, n), interpolation=cv2.INTER_AREA if o.shape[0] > n else cv2.INTER_CUBIC); o = np.maximum(o, 0); a = np.clip(o[..., 6:7], 0, 1); l = np.clip(o[..., :6] / np.maximum(a, .02), 0, 1)
        # sous les zones transparentes : la lumière voisine déborde, pour que les bords ne noircissent pas
        w = a.copy(); g = l * w
        for s in (3, 9, 21): bw = cv2.blur(w[..., 0], (s, s))[..., None]; bg = cv2.blur(g, (s, s)); l = np.where(w > .06, l, np.where(bw > 1e-3, bg / np.maximum(bw, 1e-3), l))
        e = np.clip((o[..., 7:8] * kE) ** gam, 0, 1); i, j = (k // cols) * n, (k % cols) * n; A[i:i + n, j:j + n] = np.concatenate([l[..., 0:1], l[..., 2:3], l[..., 5:6], a * bord], -1); B[i:i + n, j:j + n] = np.concatenate([l[..., 1:2], l[..., 3:4], l[..., 4:5], e * bord], -1)
    return A, cv2.resize(B, (T // 2, T // 2), interpolation=cv2.INTER_AREA)
def webp(a, q=84): b = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(b, 'WEBP', quality=q, alpha_quality=80, method=6, exact=True); return b.getvalue()
def boucle(F, n, r=12):
    """fin fondue dans le début pour tourner sans saut"""
    r = min(r, len(F) - n); return [F[k] if k >= r else F[k] * ((k + .5) / r) + F[n + k] * (1 - (k + .5) / r) for k in range(n)]
meta, P = {}, {}; ap = sys.argv[sys.argv.index('--apercu') + 1] if '--apercu' in sys.argv else None; V = []
b = lit('boule')
if len(b) >= 20:
    e99 = max(np.percentile(o[..., 7][o[..., 7] > 0], 99.5) if (o[..., 7] > 0).any() else 0 for o in b); F = [carre(o, .86, .86 / 1.12 * 1.0) for o in b]; idx = np.linspace(0, len(F) - 1, 25).round().astype(int); A, B = planche([F[i] for i in idx], 5, 5, 1 / e99, .8); P['explosion_sim.a'] = (webp(A), 'webp'); P['explosion_sim.b'] = (webp(B), 'webp'); V += [A, cv2.resize(B, (T, T))]
    meta['explosion_sim'] = dict(cols=5, lignes=5, images=25, recette='explosion_sim', champs=dict(base='boule_feu', planche='explosion_sim', n=1, vie=[2.7, 3.0], vitesse=[0, .01], taille0=[8.6, 9.0], taille1=[9.6, 10.], cone=.01, etale=0, frein=1, monte=0, turb=0, vent=.2, vrot=0, couleur=[.05, .045, .042], alpha=1, monteAlpha=.01, emission=[15, 9], chute=1, additif=.12, chaud=.9, joue=1, sol=0, doux=.8, axe=0))
f = lit('flamme')
if len(f) >= 20:
    n = 64 if len(f) >= 72 else len(f) - 8 if len(f) > 40 else 16; cote = int(n ** .5); n = cote * cote; F = [carre(o, .74, .74 / 1.35 * 1.35) for o in f]; F = boucle(F, n); e99 = max(np.percentile(o[..., 7][o[..., 7] > 0], 99.5) for o in F); A, B = planche(F, cote, cote, 1 / e99, .85); P['flamme_sim.a'] = (webp(A), 'webp'); P['flamme_sim.b'] = (webp(B), 'webp'); V += [A, cv2.resize(B, (T, T))]; meta['flamme_sim'] = dict(cols=cote, lignes=cote, images=n, recette='flamme_sim', champs=dict(base='feu', planche='flamme_sim', n=1, vie=[1.1, 1.7], vitesse=[.1, .3], taille0=[1.0, 1.4], taille1=[1.0, 1.5], monte=.5, turb=.2, vrot=0, emission=[8, 6], additif=.8))
P['meta'] = (meta, 'json'); s = os.path.join(RAC, 'public/assets/armes/effets.pk'); paquet.ecrit(s, P); print(list(meta), os.path.getsize(s) // 1024, 'Ko'); j = os.path.join(RAC, 'src/armes/planches.js'); t = open(j).read(); open(j, 'w').write(t.replace('const PRET = false;', 'const PRET = true;') if meta else t)
if ap and V: k = np.concatenate([np.concatenate([v[..., :3] * .8, np.repeat(v[..., 3:], 3, -1)], 1) for v in V], 0); k = cv2.resize(k, (k.shape[1] // 2, k.shape[0] // 2)); cv2.imwrite(ap, (np.clip(k, 0, 1) * 255).astype(np.uint8)[..., ::-1])
