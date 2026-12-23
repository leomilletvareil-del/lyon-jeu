"""Horizon de montagnes vu de Lyon : vraies directions, vraies hauteurs apparentes (Terre ronde, réfraction), d'après les sommets d'OpenStreetMap (ODbL).
   tools/verrou.sh python3 tools/rendu/alpes.py [apercu.jpg]      -> public/assets/ciel/alpes.pk (20 s la première fois)
Quatre plans : 7-25 km (monts du Lyonnais, monts d'Or), 25-60 km (Pilat, Bugey), 60-115 km (Chartreuse, Bauges, Aravis, Belledonne, Vercors), au-delà (Mont-Blanc, Vanoise, Écrins)."""
import sys, os, json, subprocess, numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(D, '..', '..'); sys.path.insert(0, os.path.join(D, '..', 'ville')); TMP = '/home/claude/raw/eq_lumiere/alpes'; os.makedirs(TMP, exist_ok=True)
LAT, LON, OEIL, N = 45.7600, 4.8270, 300., 4096; PLANS = [(7, 25), (25, 60), (60, 115), (115, 260)]
f = os.path.join(TMP, 'sommets.geojsonseq')
if not os.path.exists(f):
    subprocess.run(['osmium', 'tags-filter', os.path.join(RAC, 'data/raw/rhone-alpes.osm.pbf'), 'n/natural=peak,saddle,volcano', '-o', TMP + '/s.osm.pbf', '--overwrite'], check=True); subprocess.run(['osmium', 'export', TMP + '/s.osm.pbf', '-f', 'geojsonseq', '-o', f, '--overwrite'], check=True); os.remove(TMP + '/s.osm.pbf')
S = []
for l in open(f, encoding='utf-8'):
    q = json.loads(l.strip('\x1e\n ')); p = q['properties']
    try: h = float(str(p.get('ele', '')).replace(',', '.').replace('m', '').split(';')[0])
    except ValueError: continue
    if 150 < h < 4820: S.append((*q['geometry']['coordinates'], h, p.get('name', '')))
S += [(6.8652, 45.8326, 4806, 'Mont Blanc'), (6.8431, 45.8425, 4304, 'Dôme du Goûter'), (6.8060, 45.8361, 4052, 'Aiguille de Bionnassay')]
lo, la, h = (np.array([s[k] for s in S], np.float64) for k in range(3)); R = 6371000.; p1, p2 = np.radians(LAT), np.radians(la); dl = np.radians(lo - LON)
d = 2 * R * np.arcsin(np.sqrt(np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2)); az = np.degrees(np.arctan2(np.sin(dl) * np.cos(p2), np.cos(p1) * np.sin(p2) - np.sin(p1) * np.cos(p2) * np.cos(dl))) % 360; chute = d * d * (1 - .13) / (2 * R)
A = (np.arange(N) + .5) / N * 360; g = np.random.default_rng(4); prof = np.full((4, N), -1., np.float64); loin = np.zeros((4, N))
br = lambda s, f0: sum(np.interp(np.arange(N) / N * f0 * 2 ** o, np.arange(f0 * 2 ** o + 1), np.r_[(v := g.uniform(-1, 1, f0 * 2 ** o)), v[0]]) * .55 ** o for o in range(5))
for k, (a, b) in enumerate(PLANS):
    m = np.where((d > a * 1000) & (d <= b * 1000))[0]; rug = br(k, 260)
    for i in m:
        e = np.arctan2(h[i] - OEIL - chute[i], d[i])
        if np.degrees(e) < -.25: continue
        da = (A - az[i] + 180) % 360 - 180; z = np.abs(da) < min(25, 60000 / d[i] * 57.3); x = d[i] * np.tan(np.radians(da[z])); pente = .50 if h[i] > 1800 else .30
        H = h[i] - np.abs(x) ** .94 * pente * 1.5 + rug[z] * min(90, 12 + h[i] * .028) * np.clip(np.abs(x) / 400, .15, 1); v = np.degrees(np.arctan2(H - OEIL - chute[i], d[i])); q = np.where(z)[0]; u = v > prof[k, q]; loin[k, q[u]] = d[i]; prof[k, q[u]] = v[u]
    print(f'plan {a}-{b} km : {len(m)} sommets, au plus haut {prof[k].max():.2f}° vers {A[prof[k].argmax()]:.1f}°')
i = [s[3] for s in S].index('Mont Blanc'); print('Mont Blanc :', round(float(d[i]) / 1000, 1), 'km, azimut', round(float(az[i]), 2), 'hauteur', round(float(np.degrees(np.arctan2(h[i] - OEIL - chute[i], d[i]))), 3), '°')
im = np.clip((np.maximum(prof, -.5) + .5) / 4.5 * 255, 0, 255)  # -0,5° .. 4° ; second canal : distance, pour la neige et le bleu
u16 = np.clip((np.maximum(prof, -.5) + .5) / 4.5 * 65535, 0, 65535).astype(np.uint16); di = np.clip(loin / 1000, 0, 255).astype(np.uint8)
import paquet; paquet.ecrit(os.path.join(RAC, 'public/assets/ciel/alpes.pk'), {'meta': (dict(n=N, min=-.5, plage=4.5, plans=PLANS), 'json'), 'h': (u16, 'bin.gz'), 'd': (di, 'bin.gz')}); print(os.path.getsize(os.path.join(RAC, 'public/assets/ciel/alpes.pk')) // 1024, 'Ko')
if len(sys.argv) > 1:
    W, H = 1800, 260; c = np.full((H, W, 3), 235, np.uint8); e = 3.2 - np.arange(H) / H * 3.7
    for k in (3, 2, 1, 0): v = np.interp(60 + np.arange(W) / W * 110, A, prof[k]); c[e[:, None] < v[None]] = [(235 - 30 * (3 - k + 1), 215 - 34 * (3 - k + 1), 200 - 38 * (3 - k + 1))]
    cv2.imwrite(sys.argv[1], c)
