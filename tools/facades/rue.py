"""Vraie couleur des murs, mesurée depuis la rue : panoramas de la Métropole de Lyon (Panoramax, instance de l'IGN, Licence Ouverte 2.0), placés à 10-30 cm près.
Pour chaque façade sur rue, on relève la couleur du mur entre ses fenêtres dans deux ou trois panoramas, chacun ramené au neutre par sa chaussée ; seules ces quelques valeurs sont gardées, jamais les images.
  python3 tools/facades/rue.py index            index allégé (relevé de la Métropole seulement, un point par case de 4 m et par année) -> /home/claude/raw/eq_photo/panos.npz
  python3 tools/facades/rue.py I,J [I,J …]      relevé d'un secteur dont le paquet existe -> /home/claude/raw/eq_photo/rue/I_J.pkl { 'immeuble/j': [(r, b, L, n, sr, sb, L_sol, année)…] }
r = log(R/V), b = log(B/V) en lumière linéaire ; sr, sb : mêmes rapports pour la chaussée du même panorama."""
import sys, time, urllib.request, urllib.error, threading
from concurrent.futures import ThreadPoolExecutor
from base import *
from paquet import lit
from scipy.spatial import cKDTree
PANOS, RUE = EQ + 'panos.npz', EQ + 'rue/'; STO = 'https://panoramax-storage-public-fast.s3.gra.perf.cloud.ovh.net/derivates/'; LS, HS = 2048, 1024; HAUT = 2.1
def index():
    PA = RAW + 'eq_devantures/pano/'; I = np.load(PA + 'index.npz'); S = json.load(open(PA + 'sequences.json'))['liste']; L = json.load(open(PA + 'licences.json')); bon = np.array([(L.get(s) or {}).get('lic') == 'etalab-2.0' for s in S])
    m = (I['dens'] == 23) & bon[I['seq']] & (np.abs(I['x']) < 6500) & (np.abs(I['z']) < 7500); d = {k: I[k][m] for k in ('id', 'x', 'z', 't', 'cap', 'seq')}; an = (d['t'] // 31556952).astype(int)
    _, k = np.unique(np.stack([np.floor(d['x'] / 4), np.floor(d['z'] / 4), an], 1).astype(np.int32), axis=0, return_index=True); ids = np.frombuffer(b''.join(bytes.fromhex(v.decode()) for v in d['id'][k]), np.uint8).reshape(-1, 16)
    np.savez_compressed(PANOS + '.tmp.npz', id=ids, x=d['x'][k], z=d['z'][k], t=d['t'][k].astype(np.int32), cap=d['cap'][k], seq=d['seq'][k]); os.replace(PANOS + '.tmp.npz', PANOS); print(m.sum(), '->', len(k), 'panoramas', round(os.path.getsize(PANOS) / 1e6, 1), 'Mo')
def adresse(i): s = bytes(i).hex(); return f'{STO}{s[:2]}/{s[2:4]}/{s[4:6]}/{s[6:8]}/{s[8:12]}-{s[12:16]}-{s[16:20]}-{s[20:]}/sd.jpg', s
_places = threading.BoundedSemaphore(int(os.environ.get('LYON_TELE', '4')))
def image_pano(i):
    """petit panorama (200 ko), lu puis oublié ; repris du cache de l'équipe DEVANTURES s'il y est"""
    u, s = adresse(i); p = f'{RAW}eq_devantures/pano/sd/{s}.jpg'
    if os.path.exists(p): return cv2.imread(p)
    for k in range(4):
        try:
            with _places, urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'lyon-jeu/1.0 (outil hors ligne)'}), timeout=40) as r: return cv2.imdecode(np.frombuffer(r.read(), np.uint8), 1)
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410): return None
        except Exception: pass
        time.sleep(1.5 * 2 ** k)
    return None
def projette(P, o, cap):
    """points (n, 3) -> pixels du panorama posé en o, cap en radians depuis le nord (z du jeu vers le sud)"""
    d = P - o; a = d[:, 0] * math.cos(cap) + d[:, 2] * math.sin(cap); c = d[:, 0] * math.sin(cap) - d[:, 2] * math.cos(cap); return ((np.arctan2(a, c) / (2 * math.pi) + .5) % 1) * LS - .5, (.5 - np.arctan2(d[:, 1], np.hypot(a, c)) / math.pi) * HS - .5
def rapports(z):
    """médiane des rapports de couleur d'un échantillon BVR (n, 3) : (log R/V, log B/V, clarté L)"""
    l = np.power(np.maximum(z.astype(np.float32), 2) / 255, 2.2); y = l @ np.float32([.0722, .7152, .2126]); return float(np.median(np.log(l[:, 2] / l[:, 1]))), float(np.median(np.log(l[:, 0] / l[:, 1]))), 116 * float(np.median(y)) ** (1 / 3) - 16
def points_mur(f):
    """points du mur entre les fenêtres, du premier au troisième étage : (n, 3) dans le monde"""
    L, h = f['L'], max(p[1] for p in f['p']); s = max(f['s']); y0 = (f['rd']['y'] if f.get('rd') else s + 3.6) + .35; y1 = min(h - .7, y0 + 9.5)
    if y1 - y0 < 1.2 or L < 2.2: return None
    u, y = np.meshgrid(np.arange(.45, L - .4, .3), np.arange(y0, y1, .3)); u, y = u.ravel(), y.ravel(); k = np.ones(len(u), bool)
    for o in f['ou']: k &= ~((u > o[1] - .3) & (u < o[1] + o[3] + .3) & (y > o[2] - .3) & (y < o[2] + o[4] + .3))
    for l in f['li']:
        if l[0] == 'balcon': k &= ~((u > l[2] - .2) & (u < l[3] + .2) & (y > l[1] - .5) & (y < l[1] + 1.2))
    u, y = u[k], y[k]; o, d = f['o'], f['d']; return np.stack([o[0] + d[0] * u, y, o[1] + d[1] * u], 1) if len(u) > 24 else None
def choisit(F, P, par=3):
    """panoramas utiles à chaque façade : bien en face, dans la rue, d'années différentes -> {rang du panorama: [rangs des façades]}"""
    arbre = cKDTree(np.c_[P['x'], P['z']]); pris = {}
    for q, f in enumerate(F):
        o, d, L = f['o'], f['d'], f['L']; n = (-d[1], d[0]); c = (o[0] + d[0] * L / 2, o[1] + d[1] * L / 2); i = np.array(arbre.query_ball_point(c, 24), int)
        if not len(i): continue
        dx, dz = P['x'][i] - c[0], P['z'][i] - c[1]; w = dx * n[0] + dz * n[1]; t = np.abs(dx * d[0] + dz * d[1]); ok = (w > 2.6) & (t < 1.0 * w + L * .2)
        if not ok.any(): continue
        i, w, t = i[ok], w[ok], t[ok]; note = -np.abs(np.log(w / 8.)) - .7 * t / w + .5 * np.array([k in pris for k in i]); mis = []
        for k in np.argsort(-note):
            if any(P['t'][i[k]] // 2629746 == P['t'][m] // 2629746 for m in mis): continue            # un autre mois : autre lumière
            mis.append(i[k]); pris.setdefault(int(i[k]), []).append(q)
            if len(mis) >= par: break
    return pris
def mesure(F, sol, par=3, fils=None):
    """F = façades du paquet ({o, d, L, p, s, ou, li, rd, cle}) ; sol(x, z) -> altitude ; -> {cle: [mesures]}"""
    P = np.load(PANOS); P = {k: P[k] for k in P.files}; W = [points_mur(f) for f in F]; F, W = [f for f, w in zip(F, W) if w is not None], [w for w in W if w is not None]; D = {}
    if not F: return D
    pris = choisit(F, P, par); K = sorted(pris)
    def un(k):
        im = image_pano(P['id'][k])
        if im is None or im.shape[:2] != (HS, LS): return []
        im = cv2.blur(im, (3, 3)); x, z, cap = float(P['x'][k]), float(P['z'][k]), math.radians(float(P['cap'][k])); s = float(sol(x, z)); an = time.gmtime(int(P['t'][k])).tm_year
        if s != s: return []
        o = np.array([x, s + HAUT, z]); a = np.radians(np.r_[np.arange(-28, 29, 2.), np.arange(152, 209, 2.)]); e = np.radians(np.arange(-34, -15, 1.5)); A, E = np.meshgrid(a, e); g = im[((.5 - E / math.pi) * HS).astype(int), (((A / (2 * math.pi) + .5) % 1) * LS).astype(int)].reshape(-1, 3)      # chaussée devant et derrière la voiture
        l = g.max(1); g = g[(l > np.percentile(l, 25)) & (l < np.percentile(l, 80))]; sr, sb, sL = rapports(g); out = []
        for q in pris[k]:
            u, v = projette(W[q], o, cap); c = im[np.clip(v.round().astype(int), 0, HS - 1), u.round().astype(int) % LS].astype(np.float32); m = c.max(1); vert = (c[:, 1] > c[:, 2] * 1.03) & (c[:, 1] > c[:, 0] * 1.10); ciel = (c[:, 0] > c[:, 2] * 1.12) & (m > 140); ok = ~vert & ~ciel & (m > 14) & (m < 250)
            if ok.sum() < 20 or ok.mean() < .5: continue
            c, m = c[ok], m[ok]; j = (m >= np.percentile(m, 20)) & (m <= np.percentile(m, 85)); r, b, L = rapports(c[j]); out.append((F[q]['cle'], (r, b, L, int(ok.sum()), sr, sb, sL, an)))
        return out
    with ThreadPoolExecutor(fils or int(os.environ.get('LYON_TELE', '4'))) as T:
        for L in T.map(un, K):
            for c, m in L: D.setdefault(c, []).append(m)
    return D
def secteur_rue(I, J):
    from relief import Sol; S = Sol(); d = lit(f'{R}/public/ville/facades/s_{I}_{J}.pk'); F = [dict(f, cle=f"{b['id']}/{j}") for k, v in d.items() if k.startswith('t_') for b in v['im'] for j, f in enumerate(b['f']) if f['c'] == 0]; t = time.time(); D = mesure(F, lambda x, z: S.h(x, z)[0]); os.makedirs(RUE, exist_ok=True); pickle.dump(D, open(f'{RUE}{I}_{J}.tmp', 'wb')); os.replace(f'{RUE}{I}_{J}.tmp', f'{RUE}{I}_{J}.pkl'); print((I, J), len(F), 'façades sur rue,', len(D), 'mesurées,', sum(map(len, D.values())), 'mesures,', round(time.time() - t), 's', flush=True)
if __name__ == '__main__':
    if sys.argv[1] == 'index': index()
    else:
        for s in sys.argv[1:]: secteur_rue(*map(int, s.split(',')))
