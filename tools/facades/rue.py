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
    """relevé de la Métropole (voiture, dens = 23) partout ; dans les rues piétonnes qu'il ignore, tournées à pied ou à vélo depuis 2022 (dens = 16, caps lissés par l'équipe DEVANTURES)"""
    PA = RAW + 'eq_devantures/pano/'; I = np.load(PA + 'index.npz'); S = json.load(open(PA + 'sequences.json'))['liste']; L = json.load(open(PA + 'licences.json')); bon = np.array([(L.get(s) or {}).get('lic') == 'etalab-2.0' for s in S]); zone = bon[I['seq']] & (np.abs(I['x']) < 6500) & (np.abs(I['z']) < 7500); K = []
    sys.path.insert(0, R + '/tools/devantures'); from poses import lisse
    for m, pas in ((zone & (I['dens'] == 23), 4), (zone & (I['dens'] == 16) & (I['t'] > 1640995200), 3)):
        d = {k: I[k][m] for k in ('id', 'x', 'z', 't', 'cap', 'seq', 'dens')}; d['cap'] = d['cap'].astype(np.float32) if pas == 4 else lisse(d).astype(np.float32); an = (d['t'] // 31556952).astype(int); _, k = np.unique(np.stack([np.floor(d['x'] / pas), np.floor(d['z'] / pas), an], 1).astype(np.int32), axis=0, return_index=True); K.append({q: v[k] for q, v in d.items()})
    d = {q: np.concatenate([k[q] for k in K]) for q in K[0]}; ids = np.frombuffer(b''.join(bytes.fromhex(v.decode()) for v in d['id']), np.uint8).reshape(-1, 16)
    np.savez_compressed(PANOS + '.tmp.npz', id=ids, x=d['x'], z=d['z'], t=d['t'].astype(np.int32), cap=d['cap'], seq=d['seq'], dens=d['dens'].astype(np.int8)); os.replace(PANOS + '.tmp.npz', PANOS); print([len(k['x']) for k in K], 'panoramas', round(os.path.getsize(PANOS) / 1e6, 1), 'Mo')
def adresse(i): s = bytes(i).hex(); return f'{STO}{s[:2]}/{s[2:4]}/{s[4:6]}/{s[6:8]}/{s[8:12]}-{s[12:16]}-{s[16:20]}-{s[20:]}/sd.jpg', s
_places = threading.BoundedSemaphore(int(os.environ.get('LYON_TELE', '4')))
def image_pano(i, lire=True):
    """petit panorama (200 ko), lu puis oublié ; repris du cache de l'équipe DEVANTURES s'il y est ; sur la ferme, gardé sur le disque le temps du calcul"""
    u, s = adresse(i); p = f'{RAW}eq_devantures/pano/sd/{s}.jpg'
    if os.path.exists(p): return cv2.imread(p) if lire else True
    for k in range(4):
        try:
            with _places, urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'lyon-jeu/1.0 (outil hors ligne)'}), timeout=40) as r: o = r.read()
            if os.environ.get('FERME'): os.makedirs(os.path.dirname(p), exist_ok=True); q = f'{p}.{os.getpid()}.{threading.get_ident()}'; open(q, 'wb').write(o); os.replace(q, p)
            return cv2.imdecode(np.frombuffer(o, np.uint8), 1) if lire else True
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410): return None
        except Exception: pass
        time.sleep(1.5 * 2 ** k)
    return None
def matrice(cap, tang=0., roul=0.):
    """lignes = droite, haut, avant de l'appareil dans le monde (mêmes conventions que tools/devantures/pano.py)"""
    s, c = math.sin(cap), math.cos(cap); R0 = np.array([[c, 0, s], [0, 1, 0], [s, 0, -c]]); ct, st, cr, sr = math.cos(tang), math.sin(tang), math.cos(roul), math.sin(roul); return np.array([[cr, sr, 0], [-sr, cr, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, ct, -st], [0, st, ct]]) @ R0
def projette(P, o, cap, tang=0., roul=0.):
    """points (n, 3) -> pixels du panorama posé en o, cap en radians depuis le nord (z du jeu vers le sud)"""
    d = (P - o) @ matrice(cap, tang, roul).T; return ((np.arctan2(d[:, 0], d[:, 2]) / (2 * math.pi) + .5) % 1) * LS - .5, (.5 - np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2])) / math.pi) * HS - .5
def aplomb(im):
    """tangage et roulis de l'appareil d'après les verticales de la rue (méthode de l'équipe DEVANTURES, tools/devantures/recale.py) : une droite verticale est vue dans un plan qui contient le zénith"""
    z = cv2.GaussianBlur(cv2.cvtColor(cv2.resize(im, (1024, 512), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.); z = np.log(z + 12); z = cv2.copyMakeBorder(z, 0, 0, 4, 4, cv2.BORDER_WRAP); gx, gy = cv2.Scharr(z, cv2.CV_32F, 1, 0)[:, 4:-4], cv2.Scharr(z, cv2.CV_32F, 0, 1)[:, 4:-4]
    v0, v1 = 60, 290; gx, gy = gx[v0:v1], gy[v0:v1]; m = np.hypot(gx, gy); y, x = np.nonzero(m > np.percentile(m, 92)); a = (x + .5) / 1024 * 2 * np.pi - np.pi; e = np.pi / 2 - (y + v0 + .5) / 512 * np.pi; du, dv = -gy[y, x], gx[y, x]
    r = np.c_[np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)]; ta = np.c_[np.cos(e) * np.cos(a), np.zeros(len(a)), -np.cos(e) * np.sin(a)] * du[:, None] - np.c_[-np.sin(e) * np.sin(a), np.cos(e), -np.sin(e) * np.cos(a)] * dv[:, None]; n = np.cross(r, ta); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    w = np.minimum(m[y, x], np.percentile(m, 98)) * np.cos(e); Z = lambda t, q: np.array([np.sin(q) * np.cos(t), np.cos(q) * np.cos(t), np.sin(t)]); b0 = (0., 0.)
    for lim, pas, larg in ((.035, 2., 10.), (.022, .5, 1.5), (.014, .15, .45)):
        G = [(t, q) for t in np.radians(np.arange(-larg, larg + .01, pas)) + b0[0] for q in np.radians(np.arange(-larg, larg + .01, pas)) + b0[1]]; D = np.abs(n @ np.array([Z(t, q) for t, q in G]).T) < lim; b0 = G[int(np.argmax(w @ D))]
    t, q = b0
    for _ in range(5):                                          # moindres carrés sur les contours d'accord
        d = n @ Z(t, q); k = np.abs(d) < .02
        if k.sum() < 200: break
        dt = np.array([-np.sin(q) * np.sin(t), -np.cos(q) * np.sin(t), np.cos(t)]); dq = np.array([np.cos(q) * np.cos(t), -np.sin(q) * np.cos(t), 0]); A = np.c_[n[k] @ dt, n[k] @ dq] * w[k][:, None]; s = np.linalg.lstsq(A, -d[k] * w[k], rcond=None)[0]; t += s[0]; q += s[1]
    return (float(t), float(q)) if abs(t) < .25 and abs(q) < .25 else (0., 0.)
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
# ---------- façades vues de la rue, redressées : pour lire ce que l'avion ne voit pas
RUES = EQ + 'rues/'
ACC = EQ + 'poses_accord.npz'
def accordes():
    """poses accordées par l'équipe DEVANTURES (tools/devantures/accorde.py : panoramas d'un quartier calés ensemble, à pied comme en voiture) -> poses_accord.npz, à refaire quand elles changent"""
    import glob; D = {}
    for f in sorted(glob.glob(RAW + 'eq_devantures/poses/a_*.pkl')):
        for i, d in pickle.load(open(f, 'rb')).items():
            if d.get('fen') is not None and d['fen'] < .14 and (d.get('nf') or 0) >= 4 and (d.get('acc') is None or d['acc'] < .5) and (i not in D or d['fen'] < D[i]['fen']): D[i] = d
    K = sorted(D); q = np.array([D[i]['pose'] for i in K], np.float64).reshape(-1, 6); np.savez_compressed(ACC + '.tmp.npz', id=np.frombuffer(b''.join(bytes.fromhex(i) for i in K), np.uint8).reshape(-1, 16), pose=q, t=np.array([D[i]['t'] for i in K], np.int32), seq=np.array([D[i]['seq'] for i in K], np.int32)); os.replace(ACC + '.tmp.npz', ACC); print(len(K), 'panoramas accordés')
@functools.lru_cache(maxsize=1)
def panos():
    """index + panoramas accordés (dens = 99, pose sûre : cle `pose`)"""
    P = np.load(PANOS); P = {k: P[k] for k in P.files}; n = len(P['x']); P['pose'] = np.full((n, 6), np.nan)
    if os.path.exists(ACC):
        A = np.load(ACC); q = A['pose']; P = {k: np.concatenate([P[k], v]) for k, v in dict(id=A['id'], x=q[:, 0].astype(np.float32), z=q[:, 2].astype(np.float32), t=A['t'], cap=(np.degrees(q[:, 3]) % 360).astype(np.float32), seq=A['seq'], dens=np.full(len(q), 99, np.int8), pose=q).items()}
    return P
@functools.lru_cache(maxsize=40)
def _pano(k): im = image_pano(panos()['id'][k]); return im if im is not None and im.shape[:2] == (HS, LS) else None
@nb.njit(cache=True)
def _vers_pano(H, x0, z0, pas, ox, oz, dx, dz, nx, nz, us, ys, X, Y, Z, out):
    """1 = un toit coupe la vue entre ce point du mur et l'appareil"""
    nzz, nxx = H.shape
    for i in range(len(us)):
        bx = ox + dx * us[i] + nx * .7; bz = oz + dz * us[i] + nz * .7; D = np.hypot(X - bx, Z - bz); n = int(D / .4)
        for j in range(len(ys)):
            c = 0
            for k in range(n):
                s = k / max(1, n); a = int((bx + (X - bx) * s - x0) / pas); b = int((bz + (Z - bz) * s - z0) / pas)
                if a < 0 or b < 0 or a >= nxx or b >= nzz: continue
                if H[b, a] > ys[j] + (Y - ys[j]) * s + .6: c = 1; break
            out[j, i] = c
def plan_vues(F, parmi=None, places=None):
    """{cle: [panoramas]} : pour chaque bout de 8 m de façade, les deux mieux placés ; parmi = rangs permis, places = {rang: (x, z)} corrigés"""
    P = panos(); parmi = np.arange(len(P['x'])) if parmi is None else np.asarray(parmi); X, Z = P['x'][parmi].astype(np.float64), P['z'][parmi].astype(np.float64); out = {}; pris = set()
    if places: X, Z = [np.array([places[int(k)][c] for k in parmi]) for c in (0, 1)]
    arbre = cKDTree(np.c_[X, Z])
    for f in F:
        o, d, n, L = f['o'], f['d'], f['n'], f['L']; K = []
        for u in ([L / 2] if L < 11 else np.linspace(4, L - 4, max(2, round(L / 8)))):
            c = (o[0] + d[0] * u, o[1] + d[1] * u); i = np.array(arbre.query_ball_point(c, 25), int)
            if not len(i): continue
            dx, dz = X[i] - c[0], Z[i] - c[1]; w = dx * n[0] + dz * n[1]; t = np.abs(dx * d[0] + dz * d[1]); ok = (w > 2.2) & (w < 23) & (t < np.minimum(2.2 * w, 12))
            if not ok.any(): continue
            i, w, t = i[ok], w[ok], t[ok]; note = -np.abs(np.log(w / 9.)) - .7 * t / w + .06 * (P['t'][parmi[i]] - 1.5e9) / 3.15e7 / 5 + .3 * np.array([int(parmi[k]) in pris for k in i]) - 1.2 * (P['dens'][parmi[i]] == 16); mis = []
            for k in np.argsort(-note):
                if any(math.hypot(X[i[k]] - X[m], Z[i[k]] - Z[m]) < 2 for m in mis): continue
                mis.append(int(i[k]))
                if len(mis) == 2: break
            mis = [int(parmi[k]) for k in mis]; K += [k for k in mis if k not in K]; pris.update(mis)
        if K: out[f['cle']] = K[:8]
    return out
def contours(c, ppm, k=8):
    """carte de contours (verticaux, horizontaux) à k px/m, contraste égalisé"""
    h, w = c.shape[:2]; z = cv2.resize(c if c.dtype == np.uint8 else np.clip(c, 0, 255).astype(np.uint8), (max(4, round(w * k / ppm)), max(4, round(h * k / ppm))), interpolation=cv2.INTER_AREA); z = np.log(cv2.GaussianBlur(cv2.cvtColor(z, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.) + 8); E = []
    for dx, dy in ((1, 0), (0, 1)): S = np.abs(cv2.Sobel(z, cv2.CV_32F, dx, dy, ksize=3)); E.append(S / (cv2.boxFilter(S, -1, (33, 33)) + .03))
    return cv2.GaussianBlur(np.dstack(E), (0, 0), 1.2)
ACCORD = .20
RECENT = 1677628800                                            # immeuble construit après 2018 : seulement des vues d'après mars 2023
def cale(Er, mr, Ea, ma, uc, yc, dw, k=8):
    """petit décalage (du, dy, dw en m) qui superpose les contours vus de la rue à ceux de la photo d'avion, là où les deux voient le mur -> ((du, dy, dw), gain de corrélation) ; uc, yc : pied de l'appareil dans l'image (px)"""
    h, w = ma.shape; best = (-9., (0, 0, 0)); c0 = 0.
    def note(du, dy, e):
        s = dw / (dw + e); A = np.float32([[s, 0, uc * (1 - s) + du * k], [0, s, yc * (1 - s) - dy * k]]); R_ = cv2.warpAffine(Er, A, (w, h), flags=cv2.INTER_LINEAR); m = (cv2.warpAffine(mr, A, (w, h), flags=cv2.INTER_NEAREST) > 0) & ma; n = m.sum()
        if n < 5 * k * k: return -9.
        x, y = R_[m], Ea[m]; x, y = x - x.mean(0), y - y.mean(0); return float((x * y).sum() / math.sqrt(float((x * x).sum() * (y * y).sum()) + 1e-6)) - .035 * (abs(du) + abs(dy) + abs(e))
    c0 = note(0, 0, 0)
    for pas, amp in ((.25, (.75, .5, .5)), (.125, (.125, .125, .25))):
        C = best[1]; P = [np.arange(-q, q + .01, pas if i < 2 or pas < .2 else .5) + c for i, (q, c) in enumerate(zip(amp, C))]
        for du in P[0]:
            for dy in P[1]:
                for e in P[2]:
                    if dw + e < 2: continue
                    s = note(du, dy, e)
                    if s > best[0]: best = (s, (float(du), float(dy), float(e)))
    return best[1], best[0], c0
@functools.lru_cache(maxsize=3)
def _plan(I, J): p = f'{RUES}plan_{I}_{J}.pkl'; return pickle.load(open(p, 'rb')) if os.path.exists(p) else ({}, {})
@functools.lru_cache(maxsize=1)
def _sol(): from relief import Sol; return Sol()
def compose_vue(f, K, ap, ppm=16, ref=None):
    """mosaïque redressée d'une façade (repère de redresse()) -> (image, masque) ou None ; le panorama qui voit le mieux l'emporte, les autres ne bouchent que ses trous ; chacun est ramené au neutre par sa chaussée, à la même clarté,
    et calé sur la photo d'avion (ref = (contours, masque) à 8 px/m) quand les deux voient un même morceau de mur"""
    from lumiere import vegetation
    P = panos(); w, h = max(1, round(f['L'] * ppm)), max(1, round((f['v1'] - f['v0']) * ppm)); H, _, x0, z0, pas = masques(); H = np.asarray(H); gu, gy = np.arange(.25, max(f['L'], .5), .5), np.arange(f['v1'] - .25, min(f['v0'], f['v1'] - .5), -.5); V = []
    U, Y = np.meshgrid((np.arange(0, w + 3, 4) + .5) / ppm, f['v1'] - (np.arange(0, h + 3, 4) + .5) / ppm); g_ = lambda c: cv2.resize(c.astype(np.float32), (c.shape[1] * 4, c.shape[0] * 4), interpolation=cv2.INTER_LINEAR)[:h, :w]
    for k in K:
        im = _pano(k) if k in ap else None
        if im is None: continue
        tg, rl_, x, y_, z, cap = ap[k]; o = np.array([x, y_, z]); dw = (x - f['o'][0]) * f['n'][0] + (z - f['o'][1]) * f['n'][1]; du = (x - f['o'][0]) * f['d'][0] + (z - f['o'][1]) * f['d'][1]
        def vue(cu=0., cy=0., cw=0.):                          # calage : le mur est décalé de (cu, cy) et plus loin de cw
            s_ = (dw + cw) / dw; uu, yy = du + (U - cu - du) * s_, o[1] + (Y - cy - o[1]) * s_; Q = np.stack([f['o'][0] + f['d'][0] * uu.ravel(), yy.ravel(), f['o'][1] + f['d'][1] * uu.ravel()], 1); u, v = projette(Q, o, cap, tg, rl_)
            u = np.unwrap(np.unwrap(u.reshape(U.shape) * 2 * math.pi / LS, axis=1), axis=0) * LS / (2 * math.pi); return cv2.remap(im, np.mod(g_(u), LS), g_(v.reshape(U.shape)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        rh2 = (U - du) ** 2 + dw ** 2; q = g_(np.minimum(LS / (2 * math.pi) * dw / rh2, HS / math.pi * np.sqrt(rh2) / (rh2 + (Y - o[1]) ** 2)))      # pixels de l'image par mètre de mur
        c = np.zeros((len(gy), len(gu)), np.float32); _vers_pano(H, x0, z0, pas, f['o'][0], f['o'][1], f['d'][0], f['d'][1], f['n'][0], f['n'][1], gu, gy, o[0], o[1], o[2], c); m = (q > 7) & (cv2.resize(c, (w, h), interpolation=cv2.INTER_LINEAR) < .3)
        if m.mean() < .08 or m.sum() < 400: continue
        r = vue(); n1 = .3
        if ref is not None:
            Er = contours(r, ppm); mr = cv2.resize(m.astype(np.uint8), (Er.shape[1], Er.shape[0]), interpolation=cv2.INTER_NEAREST); (cu, cy, cw), n1, n0 = cale(Er, mr, ref[0], ref[1], du * 8, (f['v1'] - o[1]) * 8, dw)
            if os.environ.get('BAVARD'): print('   calage', f.get('rue'), round(f['L'], 1), 'pano', k, 'du dy dw', cu, cy, cw, 'accord', round(n1, 2), 'avant', round(n0, 2), 'part vue', round(float((ref[1] & (mr > 0)).mean()), 2))
            if n1 > -5 and n1 < ACCORD + (.13 if (ref[1] & (mr > 0)).mean() < .25 else 0.): continue                # les deux photos ne se superposent pas : pose douteuse, on s'en passe
            if n1 > -5 and (cu or cy or cw): r = vue(cu, cy, cw)
        m &= ~vegetation(r, np.uint8(m) * 255, ppm); a = np.radians(np.r_[np.arange(-28, 29, 2.), np.arange(152, 209, 2.)]); e = np.radians(np.arange(-34, -15, 1.5)); A, E = np.meshgrid(a, e); g = im[((.5 - E / math.pi) * HS).astype(int), (((A / (2 * math.pi) + .5) % 1) * LS).astype(int)].reshape(-1, 3); l = g.max(1); sr, sb, _ = rapports(g[(l > np.percentile(l, 25)) & (l < np.percentile(l, 80))])
        if m.sum() < 400: continue
        y = np.power(r.astype(np.float32) / 255, 2.2); ex = .30 / max(float(np.median(y[m].max(1))), .004); y *= np.float32([math.exp(-.35 * (sb + .02)), 1., math.exp(-.35 * (sr - .01))]) * min(ex, 14.); V.append((float((m * np.minimum(q, 24)).sum()) * (.15 + max(n1, 0.)), (255 * np.power(np.clip(y, 0, 1), 1 / 2.2)).astype(np.uint8), m, q))
    if not V: return None
    V.sort(key=lambda v: -v[0]); out = np.zeros((h, w, 3), np.uint8); best = np.zeros((h, w), np.float32)
    for _, r, m, q in V: q = np.where(m, q, 0); t = (best == 0) & m | (q > 2.4 * best) & m; out[t] = r[t]; best = np.where(t, q, best)
    ms = best > 0; return (out, ms) if ms.mean() > .08 else None
# ---------- vraie pose de chaque panorama : les contours des façades bien vues d'avion doivent tomber sur ceux du panorama
@nb.njit(cache=True, fastmath=True)
def _notes(PO, tg, rl_, P, ty, w, Ev, Eh, out):
    H, W = Ev.shape; ct, st, cr, sr = np.cos(tg), np.sin(tg), np.cos(rl_), np.sin(rl_); sw = w.sum()
    for n in range(len(PO)):
        x, y, z, cap = PO[n]; s, c = np.sin(cap), np.cos(cap); tot = 0.
        for i in range(len(P)):
            dx, dy, dz = P[i, 0] - x, P[i, 1] - y, P[i, 2] - z; a = c * dx + s * dz; f = s * dx - c * dz; b = ct * dy - st * f; f2 = st * dy + ct * f; a2 = cr * a + sr * b; b2 = -sr * a + cr * b
            u = int((np.arctan2(a2, f2) / 6.283185307 + .5) * W) % W; v = int((.5 - np.arctan2(b2, np.sqrt(a2 * a2 + f2 * f2)) / 3.141592654) * H)
            if 0 <= v < H: tot += w[i] * (Ev[v, u] if ty[i] == 0 else Eh[v, u])
        out[n] = tot / sw
def _contours_pano(im):
    z = cv2.resize(im, (1024, 512), interpolation=cv2.INTER_AREA); z = np.log(cv2.GaussianBlur(cv2.cvtColor(z, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), .8) + 8); z = cv2.copyMakeBorder(z, 0, 0, 24, 24, cv2.BORDER_WRAP); E = []
    for dx, dy in ((1, 0), (0, 1)): S = np.abs(cv2.Sobel(z, cv2.CV_32F, dx, dy, ksize=3)); S = cv2.GaussianBlur(np.minimum(S / (cv2.boxFilter(S, -1, (41, 41)) + .03), 4.), (0, 0), 1.6)[:, 24:-24]; E.append(((S - S[130:300].mean()) / (S[130:300].std() + 1e-6)).astype(np.float32).copy())
    return E
def _aretes(f, n=260):
    """points d'arêtes d'une façade bien vue d'avion -> (points du monde, genre 0 = verticale, 1 = horizontale) ou None"""
    from lumiere import apprete, corrige
    a = apprete(f, 12, True)
    if a is None or a['res'] < 7: return None
    vis = cv2.erode((~a['cache']).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    if vis.sum() < 14 * 144: return None
    c, _ = corrige(a['g'], a['m'], a['cache'], a['omb'], a['genre']); E = contours(c, 12); m = cv2.resize(vis.astype(np.uint8), (E.shape[1], E.shape[0]), interpolation=cv2.INTER_NEAREST) > 0; P, ty = [], []; g = np.random.default_rng(1)
    for k in (0, 1):
        e = E[..., k] * m
        if m.sum() < 200: return None
        y, x = np.nonzero((e > np.percentile(e[m], 91)) & (e >= cv2.dilate(e, np.ones((1, 3) if k == 0 else (3, 1), np.uint8)) - 1e-6))
        if len(y) < 20: return None
        i = g.permutation(len(y))[:n]; u, v = (x[i] + .5) / 8, f['v1'] - (y[i] + .5) / 8; P.append(np.stack([f['o'][0] + f['d'][0] * u, v, f['o'][1] + f['d'][1] * u], 1)); ty.append(np.full(len(i), k))
    return np.concatenate(P), np.concatenate(ty).astype(np.int64)
def pose_vraie(k, im, tg, rl_, L, s):
    """L = [(points, genre)] des façades autour ; s = altitude du sol -> (x, y, z, cap, note) recalés"""
    P_ = panos(); x, z, cap = float(P_['x'][k]), float(P_['z'][k]), math.radians(float(P_['cap'][k])); P = np.concatenate([q[0] for q in L]); ty = np.concatenate([q[1] for q in L]); w = np.concatenate([np.full(len(q[0]), 1. / len(q[0])) for q in L]) * len(L); Ev, Eh = _contours_pano(im); y0 = s + HAUT
    def essaie(C):
        C = np.array(C, np.float64); o = np.empty(len(C)); _notes(C, tg, rl_, P, ty, w, Ev, Eh, o); d2 = (C[:, 0] - x) ** 2 + (C[:, 2] - z) ** 2; q = o - (.006 if P_['dens'][k] == 16 else .05) * d2 - .15 * (C[:, 1] - y0) ** 2; i = int(q.argmax()); return C[i], float(o[i]), float(q[i])      # position annoncée à quelques décimètres : s'en écarter coûte
    if P_['dens'][k] == 16:                                    # à pied ou à vélo : position à 3 ou 4 m près, cap à 15° près
        c0, n0, _ = essaie([(x, y0, z, cap)]); caps = [math.radians(e) + t for e in np.arange(-20, 20.1, 2.5) for t in (0., math.pi)]; b1, n1, q1 = essaie([(x + a, y0, z + b, cap + e) for a in np.arange(-3.6, 3.7, .6) for b in np.arange(-3.6, 3.7, .6) for e in caps])
        for pas, pe, py in ((.3, 1., .3), (.3, 1., .2), (.15, .5, .15), (.08, .25, .08)): b1, n1, _ = essaie([(b1[0] + i * pas, b1[1] + j * py, b1[2] + l * pas, b1[3] + math.radians(e * pe)) for i in (-1, 0, 1) for j in (-1, 0, 1) for l in (-1, 0, 1) for e in (-1, 0, 1)])
        return (*[float(v) for v in b1], n1, n0)
    c0, n0, _ = essaie([(x, y0, z, cap)]); pres = np.arange(-.6, .61, .3); caps = [math.radians(e) + t for e in np.arange(-6, 6.1, .75) for t in (0., math.pi)]; b1, n1, q1 = essaie([(x + a, y0, z + b, cap + e) for a in pres for b in pres for e in caps])
    if n1 < .34: b2, n2, q2 = essaie([(x + a, y0, z + b, cap + e) for a in np.arange(-2., 2.1, .5) for b in np.arange(-2., 2.1, .5) for e in caps]); b1, n1, q1 = (b2, n2, q2) if q2 > q1 + .06 else (b1, n1, q1)
    for pas, pe, py in ((.15, .4, .15), (.15, .4, .15), (.08, .2, .08)): b1, n1, _ = essaie([(b1[0] + i * pas, b1[1] + j * py, b1[2] + l * pas, b1[3] + math.radians(e * pe)) for i in (-1, 0, 1) for j in (-1, 0, 1) for l in (-1, 0, 1) for e in (-1, 0, 1)])
    return (*[float(v) for v in b1], n1, n0)
def prepare_vues(I, J, F, besoins=None, fils=6):
    """télécharge les panoramas utiles aux façades `besoins` d'un secteur (F : toutes ses façades sur rue, repères pour recaler les poses), les recale, écrit eq_photo/rues/plan_I_J.pkl = ({cle: [panoramas]}, {panorama: (tangage, roulis, x, y, z, cap)})
    -> (façades servies, panoramas demandés, panoramas sûrs)"""
    P = panos(); S = _sol(); N = [f for f in F if besoins is None or f['cle'] in besoins]; sur = np.nonzero(P['dens'] == 99)[0]; Nn = [f for f in N if f.get('neuf')]; N = [f for f in N if not f.get('neuf')]; V = plan_vues(N, sur) if len(sur) else {}; T = {k for K in V.values() for k in K}; reste = [f for f in N if len(V.get(f['cle'], [])) < 2 * max(1, round(f['L'] / 8)) and f['L'] > 11 or f['cle'] not in V]; W = plan_vues(reste, np.nonzero(P['dens'] == 23)[0]); T |= {k for K in W.values() for k in K}      # poses accordées d'abord, relevé en voiture ensuite
    if Nn: T |= {k for K in plan_vues(Nn, np.nonzero((P['t'] > RECENT) & (P['dens'] != 16))[0]).values() for k in K}
    T = sorted(T); os.makedirs(RUES, exist_ok=True)
    def un(k): im = image_pano(P['id'][k]); return (k, aplomb(im) if P['dens'][k] != 99 else tuple(P['pose'][k][4:6])) if im is not None and im.shape[:2] == (HS, LS) else None
    with ThreadPoolExecutor(fils) as X: A = dict(q for q in X.map(un, T) if q)
    # poses vraies : façades à moins de 19 m, tournées vers l'appareil, bien vues d'avion
    B = [f for f in F if f['L'] > 4 and f['v1'] - f['v0'] > 6 and f['src']]; M = np.array([(f['o'][0] + f['d'][0] * f['L'] / 2, f['o'][1] + f['d'][1] * f['L'] / 2) for f in B]).reshape(-1, 2); ar = {}; poses = {}
    for k in sorted(A):
        if P['dens'][k] == 99: continue
        x, z = float(P['x'][k]), float(P['z'][k]); s = float(S.h(x, z)[0]); pied_ = P['dens'][k] == 16
        if s != s or not len(M): continue
        d = np.hypot(M[:, 0] - x, M[:, 1] - z); L = []
        for i in np.argsort(d)[:16]:
            f = B[i]
            if d[i] > 19 or (x - f['o'][0]) * f['n'][0] + (z - f['o'][1]) * f['n'][1] < (-1. if pied_ else 2.5): continue
            if i not in ar: ar[i] = _aretes(f)
            if ar[i] is not None: L.append(ar[i])
            if len(L) == (6 if pied_ else 5): break
        if len(L) >= (2 if pied_ else 1): poses[k] = pose_vraie(k, image_pano(P['id'][k]), *A[k], L, s)
    bons = {k: q for k, q in poses.items() if q[4] >= (.42 if P['dens'][k] == 16 else .34)}; suite = {}; brut = lambda k: (float(P['x'][k]), float(S.h(float(P['x'][k]), float(P['z'][k]))[0]) + HAUT, float(P['z'][k]), math.radians(float(P['cap'][k])))
    for k in bons: suite.setdefault(int(P['seq'][k]), []).append(k)
    def pose(k):
        """la sienne, sinon (relevé en voiture) l'écart moyen des trois panoramas sûrs les plus proches de la même tournée"""
        if P['dens'][k] == 99: return tuple(float(v) for v in P['pose'][k][:4])
        if k in bons: return bons[k][:4]
        if P['dens'][k] == 16: return None
        o = brut(k); V_ = sorted(suite.get(int(P['seq'][k]), []), key=lambda q: math.hypot(P['x'][q] - o[0], P['z'][q] - o[2]))[:3]; V_ = [q for q in V_ if math.hypot(P['x'][q] - o[0], P['z'][q] - o[2]) < 60]
        if not V_ or o[1] != o[1]: return None
        D = np.array([[a - b for a, b in zip(bons[q][:4], brut(q))] for q in V_]); m = np.median(D[:, :3], 0); c = np.angle(np.exp(1j * D[:, 3]).mean())
        if len(D) < 2 or np.abs(np.angle(np.exp(1j * (D[:, 3] - c)))).max() > math.radians(1.2): return None      # caps annoncés trop irréguliers dans cette tournée
        return (*[float(a + b) for a, b in zip(o[:3], m)], float(o[3] + c))
    A = {k: (*v, *q) for k, v in A.items() for q in [pose(k)] if q}; K = np.array(sorted(A), int); places = {k: (A[k][2], A[k][4]) for k in A}; V = plan_vues(N, K, places) if len(K) else {}; Kn = np.array([k for k in K if P['t'][k] > RECENT], int); V.update(plan_vues(Nn, Kn, places) if len(Kn) and Nn else {})
    p = f'{RUES}plan_{I}_{J}.pkl'; pickle.dump((V, A), open(p + '.tmp', 'wb')); os.replace(p + '.tmp', p); return len(V), len(T), len(A)
def marie(f, b, j, a, ppm):
    """complète la photo d'avion (a = apprete(), ou None) par les vues de la rue : là où un toit ou un arbre cachait le mur, la mosaïque prend la place, à la même lumière -> nouveau `a`, ou None s'il n'y a rien à ajouter"""
    from lumiere import corrige
    V, A = _plan(int((b['c'][0] - TX0) // 512), int((b['c'][1] - TZ0) // 512)); K = V.get(f"{b['id']}/{j}")
    if not K: return None
    con = contour(f, max(1, round(f['L'] * ppm)), max(1, round((f['v1'] - f['v0']) * ppm)), ppm) > 0; ref = c = None
    if a is not None:
        vis = ~a['cache'] & con
        if vis.sum() > .90 * con.sum(): return None
        c, _ = corrige(a['g'], a['m'], a['cache'], a['omb'], a['genre']); N = np.ones((int(.8 * ppm) + 1, 5), np.uint8); g2 = cv2.dilate(a['geo'].astype(np.uint8), N, anchor=(2, 0)) > 0; sur = vis & ~g2
        if sur.mean() > .10: E = contours(c, ppm); ref = (E, cv2.resize(sur.astype(np.uint8), (E.shape[1], E.shape[0]), interpolation=cv2.INTER_NEAREST) > 0)
    q = compose_vue(f, K, A, ppm, ref)
    if q is None: return None
    out, ms = q; ms = cv2.erode(ms.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; ms &= con; h, w = ms.shape
    if a is None or (~a['cache']).mean() < .12:                # rien de bon depuis l'avion : la rue seule
        return dict(g=out, m=np.uint8(con) * 255, V=None, cos=1., res=14., geo=np.zeros((h, w), bool), veg=np.zeros((h, w), bool), cache=~ms, omb=np.ones((h, w), np.float32), genre='ombre', inc=0., seul=1) if ms.sum() > .3 * con.sum() else None
    prend = ms & (a['cache'] | g2); com = sur & ms; L = lambda z: np.power(np.maximum(z.astype(np.float32), 2) / 255, 2.2)
    if prend.sum() < .06 * con.sum(): return None
    x, y = (c[com], out[com]) if com.sum() > 3 * ppm * ppm else (c[vis], out[ms]); G = np.median(L(x), 0) / np.maximum(np.median(L(y), 0), 1e-4); z = (255 * np.power(np.clip(L(out) * np.clip(G, .02, 12.), 0, 1), 1 / 2.2)).astype(np.float32); t = cv2.GaussianBlur(prend.astype(np.float32), (0, 0), 1.)[..., None]; t[a['cache']] = 1; t[~ms] = 0
    ombre = a['genre'] == 'ombre'; return {**a, 'g': np.clip(c * (1 - t) + z * t, 0, 255).astype(np.uint8), 'm': np.where(prend, 255, a['m']).astype(np.uint8), 'cache': a['cache'] & ~prend, 'geo': a['geo'] & ~prend, 'veg': a['veg'] & ~prend, 'omb': np.full((h, w), 1. if ombre else 0., np.float32), 'genre': 'ombre' if ombre else 'soleil', 'rue': prend}
def secteur_rue(I, J):
    from relief import Sol; S = Sol(); d = lit(f'{R}/public/ville/facades/s_{I}_{J}.pk'); F = [dict(f, cle=f"{b['id']}/{j}") for k, v in d.items() if k.startswith('t_') for b in v['im'] for j, f in enumerate(b['f']) if f['c'] == 0]; t = time.time(); D = mesure(F, lambda x, z: S.h(x, z)[0]); os.makedirs(RUE, exist_ok=True); pickle.dump(D, open(f'{RUE}{I}_{J}.tmp', 'wb')); os.replace(f'{RUE}{I}_{J}.tmp', f'{RUE}{I}_{J}.pkl'); print((I, J), len(F), 'façades sur rue,', len(D), 'mesurées,', sum(map(len, D.values())), 'mesures,', round(time.time() - t), 's', flush=True)
if __name__ == '__main__':
    if sys.argv[1] == 'index': index()
    elif sys.argv[1] == 'accordes': accordes()
    else:
        for s in sys.argv[1:]: secteur_rue(*map(int, s.split(',')))
