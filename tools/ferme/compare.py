"""« La vraie rue / le jeu » : même place, même direction, même angle de vue. La vraie image vient de Panoramax (Métropole de Lyon et contributeurs, Licence Ouverte 2.0), lue à la demande, jamais livrée avec le jeu.
   python3 tools/ferme/compare.py lots "rue Victor-Hugo;rue Mercière;…" > lots.json      (écrit aussi shots/compare/vues.json et les vraies images)
   tools/ferme/images.sh compare shots/compare "$(cat lots.json)"
   python3 tools/ferme/compare.py planche                                                 -> shots/compare/planche_<n>.jpg"""
import sys, os, json, math, re, unicodedata, urllib.request, numpy as np, cv2
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); D = R + '/shots/compare/'; os.makedirs(D, exist_ok=True); STO = 'https://panoramax-storage-public-fast.s3.gra.perf.cloud.ovh.net/derivates/'; W, H, FOV = 960, 540, 62
def sobre(s): return re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()).strip('_')
def pano(i): i = i.decode() if isinstance(i, bytes) else i; return f'{STO}{i[:2]}/{i[2:4]}/{i[4:6]}/{i[6:8]}/{i[8:12]}-{i[12:16]}-{i[16:20]}-{i[20:]}/'
def lit(u): return cv2.imdecode(np.frombuffer(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'lyon-jeu/1.0 (outil hors ligne)'}), timeout=60).read(), np.uint8), 1)
def redresse(E, cap_image, cap, tangage=0.0):
    h, w = E.shape[:2]; f = H / 2 / math.tan(math.radians(FOV / 2)); u, v = np.meshgrid(np.arange(W) - W / 2 + .5, np.arange(H) - H / 2 + .5); d = np.stack([u / f, -v / f, np.ones_like(u, float)], -1); t = math.radians(tangage)
    y, z = d[..., 1] * math.cos(t) + d[..., 2] * math.sin(t), -d[..., 1] * math.sin(t) + d[..., 2] * math.cos(t); lon = np.arctan2(d[..., 0], z) + math.radians(cap - cap_image); lat = np.arctan2(y, np.hypot(d[..., 0], z))
    return cv2.remap(E, (((lon / (2 * math.pi) + .5) % 1) * w).astype(np.float32), ((.5 - lat / math.pi) * h).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
if sys.argv[1] == 'lots':
    d = json.load(open(R + '/public/ville/reseau.json')); I = np.load('/home/claude/raw/eq_devantures/pano/index.npz'); X, Z, T, C = I['x'], I['z'], I['t'], I['cap']; V = {}; graine = 0
    for nom in sys.argv[2].split(';'):
        if '@' in nom: nom, p = nom.split('@'); x, z, cap = [float(v) for v in p.split(',')]
        else:
            L = [e for e in d['e'] if sobre(d['names'][e[1]]) == sobre(nom)]
            if not L: print('rue absente :', nom, file=sys.stderr); continue
            L.sort(key=lambda e: -len(e[-1])); P = [v / 10 for v in L[0][-1]]; P = [(a, -b) for a, b in zip(P[::2], P[1::2])]; k = max(0, len(P) // 2 - 1); (x, z), b = P[k], P[k + 1]; cap = math.degrees(math.atan2(b[0] - x, -(b[1] - z))) % 360
        q = np.hypot(X - x, Z - z); q = q + (T.max() - T) / 86400 / 365 * 1.5; i = int(np.argmin(q)); n = sobre(nom); x, z = float(X[i]), float(Z[i])
        E = lit(pano(I['id'][i]) + 'sd.jpg'); cv2.imwrite(f'{D}vrai_{n}.jpg', redresse(E, float(C[i]), cap), [1, 90]); a = math.radians(cap); dx, dz = math.sin(a), -math.cos(a)
        V[n] = [round(x, 2), round(z, 2), round(x + dx * 60, 2), round(z + dz * 60, 2), True, 'apresmidi', None, dict(de=[round(x, 2), round(z, 2), 2.45], vers=[round(x + dx * 60, 2), round(z + dz * 60, 2), 2.45], fov=FOV)]; print(nom, 'pano à', round(float(math.dist((x, z), (X[i], Z[i]))), 1), 'm', __import__('time').strftime('%Y-%m', __import__('time').gmtime(int(T[i]))), file=sys.stderr)
    json.dump(V, open(D + 'vues.json', 'w')); J = list(V); print(json.dumps([dict(vues=','.join(J[i:i + 2]), t=f'{W}x{H}', js='Object.assign(window.__VUES, ' + json.dumps({k: V[k] for k in J[i:i + 2]}) + '); 1') for i in range(0, len(J), 2)], ensure_ascii=False))
else:
    J = list(json.load(open(D + 'vues.json'))); L = []
    for n in J:
        a, b = cv2.imread(f'{D}vrai_{n}.jpg'), cv2.imread(f'{D}{n}.jpg')
        if a is None or b is None: continue
        c = np.hstack([a, b]); c = cv2.resize(c, (1280, 360), interpolation=cv2.INTER_AREA)
        for t, x in ((n + ' : la vraie rue', 8), ('le jeu', 648)): cv2.putText(c, t, (x, 352), 0, .55, (0, 0, 0), 3); cv2.putText(c, t, (x, 352), 0, .55, (255, 255, 255), 1)
        L.append(c)
    for k in range(0, len(L), 4): cv2.imwrite(f'{D}planche_{k // 4}.jpg', np.vstack(L[k:k + 4]), [1, 86]); print(f'planche_{k // 4}.jpg')
