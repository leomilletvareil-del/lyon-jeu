"""Photos de rue de Panoramax (instance de l'IGN, Licence Ouverte 2.0) : index de tous les panoramas de Lyon, fiches, licences, tuiles d'image à la demande.
  python3 tools/devantures/panoramax.py index       -> /home/claude/raw/eq_devantures/pano/index.npz + sequences.json (tuiles de couverture, 60 Mo lus, une fois)
  python3 tools/devantures/panoramax.py licences    -> licence et producteur de chaque séquence
Politesse : 4 demandes à la fois au plus, jamais deux fois la même tuile, cache borné (4 Go au plus, et toujours 6 Go libres sur le disque)."""
import os, sys, json, math, time, struct, threading, urllib.request, urllib.error, collections
import numpy as np
from concurrent.futures import ThreadPoolExecutor
RAW = os.environ.get('LYON_RAW', '/home/claude/raw/'); EQ = RAW + 'eq_devantures/'; PA = EQ + 'pano/'; API = 'https://panoramax.ign.fr/api/'; STO = 'https://panoramax-storage-public-fast.s3.gra.perf.cloud.ovh.net/derivates/'; UA = {'User-Agent': 'lyon-jeu/1.0 (outil hors ligne)'}; OX, OY = 1842511.1137, 5174721.0176
class Places:
    """au plus N téléchargements à la fois, tous processus confondus (4 ici, 3 par machine de la ferme : LYON_TELE)"""
    def __init__(s, n): s.n = n; s.l = threading.local()
    def __enter__(s):
        import fcntl
        while True:
            for k in range(s.n):
                f = open(f'/tmp/lyon-tele-{k}', 'w')
                try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); s.l.f = f; return s
                except OSError: f.close()
            time.sleep(.03)
    def __exit__(s, *a): s.l.f.close()
PLACES = Places(int(os.environ.get('LYON_TELE', '4'))); BOITE = (4.7680, 45.7050, 4.9010, 45.8110)
def prend(url, essais=5, delai=60):
    """octets d'une adresse ; None si elle n'existe pas ; attend et recommence si le serveur souffle"""
    for k in range(essais):
        with PLACES:
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=delai) as r: return r.read()
            except urllib.error.HTTPError as e:
                if e.code in (404, 403, 410): return None
                att = float(e.headers.get('Retry-After') or 0)
            except Exception: att = 0
        time.sleep(max(att, 1.5 * 2 ** k))
    raise RuntimeError('pas de réponse : ' + url)
# ---------- tuiles vectorielles : lecteur minimal
def _var(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1; r |= (c & 127) << s; s += 7
        if c < 128: return r, i
def _champs(b):
    i = 0
    while i < len(b):
        k, i = _var(b, i); t = k & 7
        if t == 0: v, i = _var(b, i)
        elif t == 2: n, i = _var(b, i); v = b[i:i + n]; i += n
        else: n = 4 if t == 5 else 8; v = b[i:i + n]; i += n
        yield k >> 3, v
def _valeur(b):
    for k, v in _champs(b): return v.decode() if k == 1 else struct.unpack('<f', v)[0] if k == 2 else struct.unpack('<d', v)[0] if k == 3 else v if k in (4, 5) else (v >> 1) ^ -(v & 1) if k == 6 else bool(v)
def _suite(b):
    i, T = 0, []
    while i < len(b): v, i = _var(b, i); T.append(v)
    return T
def couches(b):
    """tuile -> [(nom, [(propriétés, géométrie brute)], étendue)]"""
    for k, v in _champs(b):
        if k != 3: continue
        nom, cles, vals, F, ext = '', [], [], [], 4096
        for q, w in _champs(v):
            if q == 1: nom = w.decode()
            elif q == 2: F.append(w)
            elif q == 3: cles.append(w.decode())
            elif q == 4: vals.append(_valeur(w))
            elif q == 5: ext = w
        out = []
        for w in F:
            P, g = {}, []
            for q, u in _champs(w):
                if q == 2: T = _suite(u); P = {cles[a]: vals[c] for a, c in zip(T[::2], T[1::2])}
                elif q == 4: g = _suite(u)
            out.append((P, g))
        yield nom, out, ext
def tuile_de(lon, lat, z): n = 2 ** z; return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
def lonlat(x, y, z): n = 2 ** z; return x / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
def index():
    from pyproj import Transformer
    os.makedirs(PA, exist_ok=True); tr = Transformer.from_crs(4326, 3946, always_xy=True); z = 15; x0, y1 = tuile_de(BOITE[0], BOITE[1], z); x1, y0 = tuile_de(BOITE[2], BOITE[3], z); T = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]; S, P, vus = {}, [], set(); octets = 0; print(len(T), 'tuiles de couverture', flush=True)
    with ThreadPoolExecutor(4) as ex:
        for (x, y), b in zip(T, ex.map(lambda t: prend(f'{API}map/{z}/{t[0]}/{t[1]}.mvt'), T)):
            if not b: continue
            octets += len(b)
            for nom, F, ext in couches(b):
                for p, g in F:
                    if nom == 'sequences': S.setdefault(p['id'], {k: p.get(k) for k in ('account_id', 'model', 'type', 'date', 'gps_accuracy', 'h_pixel_density')})
                    elif nom == 'pictures' and p['id'] not in vus and p.get('type') == 'equirectangular' and len(g) >= 3:
                        vus.add(p['id']); lo, la = lonlat(x + ((g[1] >> 1) ^ -(g[1] & 1)) / ext, y + ((g[2] >> 1) ^ -(g[2] & 1)) / ext, z); P.append((p['id'], lo, la, p['ts'], p.get('heading') or 0, p.get('first_sequence') or '', p.get('h_pixel_density') or 0, p.get('account_id') or ''))
    X, Y = tr.transform(np.array([p[1] for p in P]), np.array([p[2] for p in P])); seq = sorted({p[5] for p in P}); rs = {s: i for i, s in enumerate(seq)}
    import calendar
    ts = np.array([calendar.timegm(time.strptime(p[3][:19], '%Y-%m-%d %H:%M:%S')) for p in P], np.int64)
    np.savez_compressed(PA + 'index.tmp.npz', id=np.array([p[0].replace('-', '') for p in P], 'S32'), x=np.float32(np.asarray(X) - OX), z=np.float32(-(np.asarray(Y) - OY)), t=ts, cap=np.int16([p[4] for p in P]), dens=np.int8([p[6] for p in P]), seq=np.int32([rs[p[5]] for p in P])); os.replace(PA + 'index.tmp.npz', PA + 'index.npz')
    C = collections.Counter(p[7] for p in P); json.dump(dict(liste=seq, fiches={s: S.get(s, {}) for s in seq}), open(PA + 'sequences.json', 'w')); an = collections.Counter(p[3][:7] for p in P); print(len(P), 'panoramas,', len(seq), 'séquences,', round(octets / 1e6), 'Mo lus ; comptes', C.most_common(8)); print(sorted(an.items()))
def licences():
    """licence de chaque séquence (une demande légère par séquence, la fiche est gardée)"""
    q = PA + 'licences.json'; D = json.load(open(q)) if os.path.exists(q) else {}; L = [s for s in json.load(open(PA + 'sequences.json'))['liste'] if s and s not in D]; print(len(L), 'séquences à demander', flush=True)
    def une(s):
        b = prend(f'{API}collections/{s}'); c = json.loads(b) if b else {}; return s, dict(lic=c.get('license'), prod=(c.get('providers') or [{}])[0].get('name'), titre=c.get('title'), n=(c.get('stats:items') or {}).get('count'))
    with ThreadPoolExecutor(4) as ex:
        for k, (s, d) in enumerate(ex.map(une, L)):
            D[s] = d
            if k % 100 == 99: json.dump(D, open(q + '.tmp', 'w')); os.replace(q + '.tmp', q); print(k + 1, flush=True)
    json.dump(D, open(q + '.tmp', 'w')); os.replace(q + '.tmp', q); print(collections.Counter((d['prod'], d['lic']) for d in D.values()).most_common(30))
if __name__ == '__main__': {'index': index, 'licences': licences}[sys.argv[1]]()
