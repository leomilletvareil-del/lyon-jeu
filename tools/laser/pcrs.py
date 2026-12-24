"""Plan à 10 cm (PCRS, Métropole de Lyon, Licence Ouverte) -> tableaux compacts en repère du jeu, un fichier par arrondissement.
usage : pcrs.py <2..9>   -> /home/claude/raw/laser/pcrs/<arr>.npz ; pour chaque couche c : c_p (n,3) sommets x, z, y (y = altitude NGF - 168, NaN si absente) et c_i (m+1,) débuts des lignes.
Couches : points (points levés, au centimètre), limites (bordures), marches, murs, quais, seuils, facades, saillies, piliers, piles, arbres, rails, affleurants."""
import zipfile, re, time
from commun import *
COUCHES = {b'PointLevePCRS': 'points', b'LimiteVoiriePCRS': 'limites', b'MarcheEscalierPCRS': 'marches', b'MurPCRS': 'murs', b'QuaiFluvioMaritimePCRS': 'quais', b'SeuilPCRS': 'seuils', b'FacadePCRS': 'facades',
           b'ProeminenceBatiPCRS': 'saillies', b'PilierParticulierPCRS': 'piliers', b'PilePontPCRS': 'piles', b'ArbrePCRS': 'arbres', b'RailPCRS': 'rails', b'AffleurantPCRS': 'affleurants'}
OBJ = re.compile(rb'<pcrs:featureMember>\s*<pcrs:(\w+)(.*?)</pcrs:featureMember>', re.S); POS = re.compile(rb'<gml:pos(?:List)?[^>]*>([^<]+)</gml:pos')
def ajoute(P, I, c, txt):
    a = np.fromstring(txt, sep=' ')
    if len(a) % 3 or not len(a): return
    a = a.reshape(-1, 3); P[c].append(a); I[c].append(len(a))
def range_(P, I):
    out = {}
    for c in P:
        if not P[c]: continue
        a = np.concatenate(P[c]); y = np.where(np.abs(a[:, 2]) < 1, np.nan, a[:, 2] - Y0)
        out[c + '_p'] = np.stack([a[:, 0] - OX, -(a[:, 1] - OY), y], 1).astype(np.float32); out[c + '_i'] = np.concatenate([[0], np.cumsum(I[c])]).astype(np.int32)
    return out
def fichier(chemin):
    P = {c: [] for c in COUCHES.values()}; I = {c: [] for c in P}
    with zipfile.ZipFile(chemin) as z, z.open(z.namelist()[0]) as f:
        reste = b''
        while True:
            b = f.read(1 << 24)
            if not b: break
            b = reste + b; fin = 0
            for m in OBJ.finditer(b):
                fin = m.end(); c = COUCHES.get(m[1])
                if c is None: continue
                for p in POS.finditer(m[2]): ajoute(P, I, c, p[1])
            reste = b[fin:]
    return range_(P, I)
if __name__ == '__main__':
    import warnings; warnings.filterwarnings('ignore')
    for a in sys.argv[1:]:
        t = time.time(); d = fichier(OFF + f'pcrs/6938{a}.zip'); sauve(LAS + f'pcrs/{a}.npz', **d)
        print(a, {k[:-2]: (len(v) - 1, round(float(np.isfinite(d[k[:-2] + '_p'][:, 2]).mean()), 2)) for k, v in d.items() if k.endswith('_i')}, round(time.time() - t, 1), 's', flush=True)
