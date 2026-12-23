"""Sorties du réseau de segmentation, gardées par immeuble (eq_photo/seg/) pour le centre : la chaîne peut y repasser sans les recalculer."""
import zlib
from lecture import *
D = EQ + 'seg/'; os.makedirs(D, exist_ok=True)
def cle(f): return (round(f['o'][0], 2), round(f['o'][1], 2), round(f['L'], 2), round(f['v0'], 2), round(f['v1'], 2), f['cl'])
def utile(f):
    A = f['L'] * (f['v1'] - f['v0']); return (bool(f['src']) or f['cl'] == 'rue') and f['v1'] - f['v0'] > 2.4 and f['L'] > 1.0 and A > (6 if f['cl'] == 'rue' else 22) and f['cl'] != 'pignon'
def lis(b):
    p = f'{D}{b["id"]}.pkl'
    if not os.path.exists(p): return {}
    return pickle.load(open(p, 'rb'))
def probas(e):
    if e is None: return None
    s, z = e; q = np.frombuffer(zlib.decompress(z), np.uint8).reshape(s).astype(np.float32) / 255; return q
def comprime(p): q = np.clip(p * 255 + .5, 0, 255).astype(np.uint8); return q.shape, zlib.compress(q.tobytes(), 1)
def central(f): return -1280 <= f['o'][0] < 1280 and -2176 <= f['o'][1] < 896
def finesse(f):
    """pixels par mètre donnés au réseau : le centre au plus fin, ailleurs l'architecture est plus simple et plus grande"""
    grand_ = f['L'] * (f['v1'] - f['v0']) > 320; plein = central(f) or bool(os.environ.get('FERME')); return (21 if grand_ else 24) - (0 if plein else 3) if f['cl'] == 'rue' else 18 if plein else 16      # sur la ferme, tout au plus fin
def garde(b, e): t = f'{D}{b["id"]}.tmp'; pickle.dump(e, open(t, 'wb'), protocol=4); os.replace(t, t[:-4] + '.pkl')
