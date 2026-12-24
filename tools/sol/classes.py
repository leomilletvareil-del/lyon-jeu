"""Suite de surfaces.py : partage tout le sol de la zone en classes exactes, sans recouvrement. -> eq_rues/classes.pkl
liste de (classe, materiau, geometrie) par priorité ; classes : chaussee cyclable marches pieton place allee trottoir vert talus cour eau bati"""
import pickle, collections, cv2
from commun import *
from surfaces_outils import *
O = osm(); D = pickle.load(open(EQ + 'chaussees.pkl', 'rb'))
H1 = np.load(RAW + 'relief_1m.npz')['h']
B, CHA, voies = D['B'], D['chaussee'], D['voies']
EAU = U([g for p, g, c in O if p.get('water') == 'river' and 'Poly' in g.geom_type]).intersection(ZONE.buffer(2))
# le bord réel de l'eau : là où le relief est au niveau du fleuve
me = (H1 < -5.6).astype(np.uint8); me = cv2.morphologyEx(me, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
def vecteur(m, pas=1.0, tol=.5, aire=20):
    """masque -> polygones aux bords lissés"""
    f = cv2.GaussianBlur(cv2.resize(m * 255, None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR), (0, 0), 1.6 * max(tol, .5)); f = (f > 127).astype(np.uint8)
    cs, hi = cv2.findContours(f, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hi is None: return Polygon()
    k = pas / 2; o = np.array([X0 - .25 * pas, Z0 - .25 * pas]); L = [cv2.approxPolyDP(c, tol / k * .8, True)[:, 0] * k + o for c in cs]
    ext = [Polygon(c, [L[j] for j in fils(hi[0], i) if len(L[j]) > 2 and Polygon(L[j]).area > aire]).buffer(0) for i, c in enumerate(L) if hi[0][i][3] < 0 and len(c) > 2 and Polygon(c).area > aire]
    return propre(U(ext), aire)
def fils(h, i):
    j = h[i][2]
    while j >= 0: yield j; j = h[j][0]
eau = vecteur(me, 1.0, .6, 300)
eau = propre(eau.intersection(EAU.buffer(6)), 200)
print('eau', round(eau.area))
VERTS = dict(landuse={'grass', 'village_green', 'flowerbed', 'forest', 'meadow', 'greenery', 'shrubs', 'vineyard', 'allotments', 'scrub;flowerbed', 'cemetery'}, natural={'wood', 'scrub', 'grassland', 'shrubbery', 'shrubs', 'shrub_row'})
vert, bois, parc = [], [], []
for p, g, c in O:
    if 'Poly' not in g.geom_type or not dehors(p) or not g.intersects(ZONE) or 'building' in p: continue
    if p.get('natural') == 'wood' or p.get('landuse') == 'forest' or p.get('natural') == 'scrub': bois.append(g)
    if any(p.get(k) in v for k, v in VERTS.items()): vert.append(g)
    elif p.get('leisure') in ('park', 'garden'): parc.append(g)
vert, bois, parc = U(vert), U(bois), U(parc)
# ---------- pistes cyclables séparées ----------
cyc = U([g.buffer((nombre(p.get('width')) or (3.0 if p.get('oneway') not in ('yes',) else 2.0)) / 2, cap_style='flat') for p, g, c in O if g.geom_type == 'LineString' and p.get('highway') == 'cycleway' and dehors(p) and not pont(p) and p.get('cycleway') != 'crossing' and g.intersects(ZONE)])
# ---------- escaliers ----------
esc = []
for p, g, c in O:
    if g.geom_type != 'LineString' or p.get('highway') != 'steps' or not dehors(p) or not g.intersects(ZONE) or g.length < .6: continue
    P = np.array(g.coords)[:, :2]; x = (P[:-1] + P[1:]) / 2; t = np.diff(P, axis=0); l = np.hypot(*t.T); l[l == 0] = 1; t /= l[:, None]
    f = np.minimum(libre(B, x[:, 0], x[:, 1], -t[:, 1], t[:, 0], 6), libre(B, x[:, 0], x[:, 1], t[:, 1], -t[:, 0], 6))
    w = nombre(p.get('width')) or min(3.2, max(1.4, 2 * float(np.median(f)) - .3))
    esc.append(dict(P=P, w=w, p=p, g=g.buffer(w / 2, cap_style='flat', join_style='mitre', mitre_limit=2).difference(B)))
marches = U([e['g'] for e in esc])
# ---------- rues piétonnes et zones de rencontre à plat ----------
piet = collections.defaultdict(list)
for p, g, c in O:
    if g.geom_type != 'LineString' or p.get('highway') != 'pedestrian' or not dehors(p) or pont(p) or p.get('area') == 'yes' or not g.intersects(ZONE): continue
    P = np.array(shapely.segmentize(g, 4.0).coords)[:, :2]
    if len(P) < 2: continue
    t = np.gradient(P, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; w = nombre(p.get('width'))
    lim = 9 if 'Quai' not in p.get('name', '') and 'Berge' not in p.get('name', '') else 3
    a = np.minimum(libre(B, P[:, 0], P[:, 1], t[:, 1], -t[:, 0], lim) + .3, lim); b = np.minimum(libre(B, P[:, 0], P[:, 1], -t[:, 1], t[:, 0], lim) + .3, lim)
    if w and w > 3: a = np.minimum(a, w / 2 + 1); b = np.minimum(b, w / 2 + 1)
    A_ = P + np.stack([t[:, 1], -t[:, 0]], 1) * a[:, None]; B_ = P + np.stack([-t[:, 1], t[:, 0]], 1) * b[:, None]
    q = [Polygon([A_[i], A_[i + 1], B_[i + 1], B_[i]]).convex_hull for i in range(len(P) - 1)] + [Point(x).buffer(min(u, v), 6) for x, u, v in zip(P[1:-1], a[1:-1], b[1:-1])]
    m = surf(p, MATP, 'trottoir')
    if m == 'dalle_granit' and p.get('name') in ('Rue Victor Hugo', 'Rue de la République', 'Place de la République'): m = 'dalle_granit'
    elif m == 'dalle_granit': m = 'pave'
    if m == 'trottoir' and 'Berge' not in p.get('name', '') and 'Quai' not in p.get('name', ''):  # rues piétonnes : jamais d'enrobé dans le centre ancien
        c0 = g.centroid; m = 'pave_vieux' if c0.x < -230 and c0.y > -1100 else 'dalle_granit' if c0.x > -230 and -1150 < c0.y < 500 and c0.x < 520 else 'pave'
    piet[m].append(U(q))
# ---------- places ----------
plac = collections.defaultdict(list)
for p, g, c in O:
    if 'Poly' not in g.geom_type or not dehors(p) or not g.intersects(ZONE) or pont(p): continue
    if p.get('highway') in ('pedestrian', 'footway') and p.get('area') == 'yes' or (p.get('highway') and p['_id'][0] == 'a' and int(p['_id'][1:]) % 2 == 1):
        m = surf(p, MATP, 'dalle_granit' if p.get('place') == 'square' else 'trottoir')
        if p.get('name') in ('Place Bellecour', 'Place Antonin-Poncet', 'Place de la Croix-Rousse', 'Place Carnot') and m == 'gravier': m = 'gore_rouge'
        plac[m].append(g)
    elif p.get('leisure') in ('playground', 'pitch') and p.get('surface'): plac[surf(p, MATP, 'gore_rouge')].append(g)
# ---------- allées et sentiers (hors trottoirs) ----------
al = collections.defaultdict(list); trot_l = []
for p, g, c in O:
    if g.geom_type != 'LineString' or p.get('highway') not in ('footway', 'path', 'track') or not dehors(p) or pont(p) or not g.intersects(ZONE): continue
    if p.get('footway') in ('sidewalk', 'crossing', 'traffic_island', 'link'):
        if p.get('footway') == 'sidewalk': trot_l.append((p, g))
        continue
    w = nombre(p.get('width')) or (2.4 if p['highway'] == 'footway' else 1.4); al[surf(p, MATP, 'gravier')].append(g.buffer(w / 2))
    trot_l.append((p, g))
R = []                                                                     # résultat ordonné
libre_ = [ZONE.difference(B)]
import time; t0 = time.time()
def prend(classe, mat, g, a=.4):
    print(classe, mat, round(time.time() - t0), 's', flush=True)
    g = propre(propre(g, 0).intersection(libre_[0], grid_size=GR), a)
    if g.is_empty: return
    R.append((classe, mat, g)); libre_[0] = propre(libre_[0].difference(g, grid_size=GR), .02)
prend('eau', 'eau', eau, 5)
for m, g in D['chaussees'].items(): prend('chaussee', m, g)
prend('marches', 'marches', marches)
from retouches import speciales
for c_, m_, g_ in speciales(): prend(c_, m_, g_)
prend('cyclable', 'asphalte', cyc)
allees = {m: U(l) for m, l in al.items()}
bellecour = [g for p, g, c in O if p.get('name') == 'Place Bellecour' and p.get('highway') == 'pedestrian' and 'Poly' in g.geom_type]
for m, g in allees.items():                                                # dans la verdure et les parcs, les allées passent devant
    prend('allee', m, g.intersection(U([vert, parc, *bellecour])))
prend('vert', 'herbe', vert, 1.5)
for m in ('pave_vieux', 'pave', 'dalle_granit', 'beton', 'trottoir'):
    if m in plac: prend('place', m, U(plac[m]))
for m in ('gore_rouge', 'gravier', 'terre', 'herbe', 'bois'):
    if m in plac: prend('place', m, U(plac[m]))
for m, l in piet.items(): prend('pieton', m, U(l))
# ---------- trottoirs ----------
r = libre_[0]; cz = CHA.buffer(8.5)
ouv = propre(r.buffer(-.9, join_style=2).buffer(.95, join_style=2).intersection(r), 1)          # coupe les porches et passages étroits
pub = U([g.buffer(1.5) for p, g in trot_l] + [CHA.buffer(1.2)])
morceaux = [q for q in polys(ouv)]
from shapely.strtree import STRtree
tp = STRtree(morceaux); k = set(tp.query(pub, 'intersects').tolist()) if morceaux else set()
publics = U([morceaux[i] for i in k])
prive = propre(r.difference(publics), .5)
fins = propre(prive.intersection(CHA.buffer(2.4)), .1)                                          # trottoirs étroits le long des façades
publics = propre(U([publics, fins]), 0)
cz = U([cz] + [g.buffer(3.0) for p, g in trot_l])
trot = propre(publics.difference(parc).intersection(cz), .3)
# matériau du trottoir : par morceau, celui des trottoirs OSM qui le longent
tl = STRtree([g for p, g in trot_l]); par = collections.defaultdict(list)
for q in polys(trot):
    c = collections.Counter()
    for i in tl.query(q, 'intersects'):
        p, g = trot_l[i]; shapely.prepare(q); c[surf(p, MATP, 'trottoir')] += g.length * float(shapely.contains_xy(q, *np.array(g.interpolate([.1, .3, .5, .7, .9], normalized=True).tolist() and [[a.x, a.y] for a in g.interpolate([.1, .3, .5, .7, .9], normalized=True)]).T).mean())
    m = c.most_common(1)[0][0] if c else 'trottoir'
    par[m if m in ('trottoir', 'dalle_granit', 'pave', 'pave_vieux', 'beton') else 'trottoir'].append(q)
for m, l in par.items(): prend('trottoir', m, U(l), .1)
for m, g in allees.items(): prend('allee', m, g)
prend('vert', 'herbe', parc, 1)
# ---------- le reste : verdure ou sol nu selon la photo aérienne ----------
im = cv2.imread(EQ + 'ortho_25.jpg'); s = cv2.resize(im, None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA).astype(np.float32); del im
ex = 2 * s[:, :, 1] - s[:, :, 2] - s[:, :, 0]; cl = s.sum(2)
v = ((ex > 9) & (ex > .045 * cl)).astype(np.uint8); v = cv2.medianBlur(v * 255, 5) // 255
gv = vecteur(v, 2.0, 1.2, 40)
gx = cv2.Sobel(H1, cv2.CV_32F, 1, 0, scale=.125); gy = cv2.Sobel(H1, cv2.CV_32F, 0, 1, scale=.125)
pente = (cv2.blur(np.hypot(gx, gy), (7, 7)) > .38).astype(np.uint8)[::2, ::2]
prend('talus', 'herbe', U([bois, vecteur(pente, 2.0, 1.2, 60).intersection(gv.buffer(1))]).difference(CHA.buffer(1)).difference(EAU.buffer(14)), 2)
prend('vert', 'herbe', gv, 6)
prend('libre', 'trottoir', publics, .3)
ancien = box(-560, -1150, 520, 300).union(box(-760, -2000, 330, -1150))
prend('cour', 'pave', libre_[0].intersection(ancien), .02)                                        # cours et traboules du centre ancien
prend('cour', 'beton', libre_[0], 0)
A = collections.Counter()
for c, m, g in R: A[(c, m)] += round(g.area)
for k_, a in A.items(): print(*k_, a)
print('manque', round(ZONE.difference(B).area - sum(g.area for c, m, g in R)))
# ---------- murs de quais et de soutènement : bandes étroites relevées dans le modèle de terrain ----------
import glob
T = np.concatenate([np.load(f)['t'] for f in sorted(glob.glob(EQ + 'tin_?.npz'))]).astype(np.float64)
n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); a_ = np.linalg.norm(n, axis=1); co = np.abs(n[:, 1]) / np.maximum(a_, 1e-9); hh = np.ptp(T[:, :, 1], axis=1)
k = (co < .5) & (hh > .7) & (T[:, :, 1].min(1) > 100) & (a_ > .05)
c_ = T[k].mean(1); d_ = np.array([1]); q = [Polygon(t) for t in T[k][:, :, [0, 2]] if abs((t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])) > 1e-5]
murs = U([x.buffer(.16, 2) for x in q]).intersection(ZONE)
murs = propre(murs.buffer(.25, 2).buffer(-.27, 2).simplify(.08), 1.2)
murs = MultiPolygon([m for m in polys(murs) if max(m.minimum_rotated_rectangle.exterior.length / 2, 0) > 3.5])
print('murs', len(polys(murs)), round(murs.area))
# ---------- tabliers de ponts : contour exact de la maquette, là où le tablier est au-dessus du sol ----------
P1 = np.load(RAW + 'relief_1m.npz')['p']; tab = []
for f in sorted(glob.glob(RAW + 'pkl/pont_?.pkl')):
    for ob in pickle.load(open(f, 'rb')): tab.append(U([Polygon(s_['rings'][0][:, [0, 2]]).buffer(.03) for s_ in ob['surfs'] if len(s_['rings'][0]) > 3]))
tab = propre(U(tab).intersection(vecteur(cv2.dilate((~np.isnan(P1)).astype(np.uint8), np.ones((3, 3), np.uint8)), 1.0, .5, 30)).simplify(.05), 20)
ponts = []; reste = tab
for m_, g_ in D['ponts'].items(): q_ = propre(g_.buffer(.4).buffer(-.4).intersection(reste), 1); ponts.append(('chaussee', m_, q_)); reste = propre(reste.difference(q_, grid_size=GR), .3)
piste = U([g.buffer((nombre(p.get('width')) or 2.4) / 2, cap_style='flat') for p, g, c in O if g.geom_type == 'LineString' and p.get('highway') == 'cycleway' and pont(p) and g.intersects(ZONE)]); q_ = propre(piste.intersection(reste), 1); ponts.append(('cyclable', 'asphalte', q_)); reste = propre(reste.difference(q_, grid_size=GR), .3)
ponts.append(('trottoir', 'trottoir', reste)); print('ponts', {(a, b): round(g.area) for a, b, g in ponts})
import json
E_ = [dict(contour=[[round(float(a), 1), round(float(b), 1)] for a, b in q.exterior.coords[:-1]], trous=[[[round(float(a), 1), round(float(b), 1)] for a, b in r.coords[:-1]] for r in q.interiors if Polygon(r).area > 60], y=-6, type='saone' if q.representative_point().x < 100 and q.representative_point().y > -1400 else 'rhone') for q in polys(eau.buffer(2.5).simplify(.8)) if q.area > 200]
from retouches import bassins
json.dump(E_ + bassins(), open(RAC + '/public/ville/sol/eau.json', 'w'), separators=(',', ':')); print('eau', [(e['type'], len(e['contour'])) for e in E_])
pickle.dump(dict(ponts=ponts, tab=tab, murs=murs, classes=R, escaliers=esc, B=B, bois=bois, parc=parc, trottoirs=[(p, g) for p, g in trot_l]), open(EQ + 'classes.pkl', 'wb'), protocol=4)
