"""Publie le relief : public/ville/relief/loin.pk (16 m, ville + 3,2 km), r_I_J.pk, etat.json, puis refait le sommaire de la ville.
usage : publie.py [--essai]     (--essai : écrit loin.pk sans rien publier)
Rien n'est publié tant que loin.pk et les 30 secteurs du centre ne sont pas prêts : le jeu passe au relief par secteur dès qu'il voit un r_I_J.pk."""
import shutil, subprocess, time
import cv2, shapely, osm, eaux
from commun import *
from fond import LX0, LZ0, LNX, LNZ
import paquet
R = LAS + 'relief/'; PUB = RAC + '/public/ville/relief/'; ECH = .02
def loin():
    """le laser 2018 au pas de 16 m, remplacé par la moyenne du relief fin là où il existe"""
    d = np.load(LAS + 'ept/loin_16m.npz'); h = d['h'].copy(); e = d['eau']; ne = d['ne']; n = d['n']; fait = np.zeros(h.shape, bool)
    m = cv2.medianBlur(h.astype(np.float32), 5); h = np.where((np.abs(h - m) > 14) | (n == 0) & (np.abs(h - m) > 6), m, h)          # points aberrants
    g = shapely.union_all([g for p, g in osm.lit('eau') if 'Poly' in g.geom_type and p.get('natural') == 'water' and g.area > 6000]); eau = masque(g, LX0, LZ0, LNX, LNZ, 16) > 0; w = np.where(np.isfinite(e) & eau, ne, 0).astype(np.float32); a = np.where(w > 0, np.nan_to_num(e) * w, 0).astype(np.float32)
    A, W = cv2.GaussianBlur(a, (0, 0), 5), cv2.GaussianBlur(w, (0, 0), 5); m = masque(shapely.union_all([g for n_, t, y, g in eaux.lit() if t in ('rhone', 'saone', 'port')]), LX0, LZ0, LNX, LNZ, 16) > 0; h = np.where(eau & (W > .02), A / np.maximum(W, 1e-6), h); h = np.where(m, -6., h)     # la retenue de Pierre-Bénite
    for I, J in fins():
        f = R + f'r_{I}_{J}.npz'
        if not os.path.exists(f): continue
        q = np.load(f)['h']; o = np.pad(q, 8, mode='edge'); m = cv2.blur(o, (15, 15))[8:-8, 8:-8][::16, ::16]; ox, oz = origine(I, J); a, b = int((ox - LX0) // 16), int((oz - LZ0) // 16)
        w = q[::16, ::16]; m = np.where(np.isfinite(np.load(f)['eau'][::16, ::16]), w, m); h[b:b + 33, a:a + 33] = m; fait[b:b + 33, a:a + 33] = True
    v = np.round(h / ECH).clip(-32000, 32000).astype(np.int16)
    meta = dict(x0=LX0, z0=LZ0, pas=16, nx=LNX, nz=LNZ, ech=ECH, eau=-6.0, version=int(time.time())); f = R + 'loin.pk'; paquet.ecrit(f + '.tmp', {'meta': (meta, 'json'), 'h': (v, 'bin.gz')}); os.replace(f + '.tmp', f)
    print('loin.pk', v.shape, os.path.getsize(f) // 1024, 'Ko, altitudes', round(float(h.min()), 1), round(float(h.max()), 1), ', refait par le relief fin :', round(float(fait.mean()), 2)); return h
def copie(f, g):
    os.makedirs(os.path.dirname(g), exist_ok=True); shutil.copyfile(f, g + '.tmp'); os.replace(g + '.tmp', g)
if __name__ == '__main__':
    loin()
    if '--essai' in sys.argv: sys.exit()
    P = [s for s in fins() if os.path.exists(R + f'pk/r_{s[0]}_{s[1]}.pk')]; C = [(I, J) for I in range(5) for J in range(6)]; m = [s for s in C if s not in P]
    if m: sys.exit(f'secteurs du centre absents : {m}')
    copie(R + 'loin.pk', PUB + 'loin.pk'); E = {}
    for I, J in C + [s for s in P if s not in C]:
        f = R + f'pk/r_{I}_{J}.pk'; g = PUB + f'r_{I}_{J}.pk'; b = open(f, 'rb').read()
        fige = I < 4 and (I, J) in C                                       # les 24 secteurs pleins du centre appartiennent à RUES (tk_relief.py) : jamais réécrits
        if not (os.path.exists(g) and (fige or open(g, 'rb').read() == b)): copie(f, g)
        q = paquet.lit(g)['meta']; E[f'{I}_{J}'] = dict(version=q['version'], source={1: 'modele2018', 2: 'laser2018', 3: 'laser2023'}.get(q['source'], '?'), eaux=q.get('eaux', []))
    ecrit_json(PUB + 'etat.json', dict(secteurs=E, note='version 1 : modèle 2018 calé sur les points levés ; version 2 : laser 2023 et 2018, points levés, définitif ; centre (version 1) : relief de RUES')); print(len(E), 'secteurs publiés,', sum(os.path.getsize(PUB + f) for f in os.listdir(PUB)) // 1024, 'Ko'); subprocess.run([sys.executable, RAC + '/tools/index_ville.py'])
