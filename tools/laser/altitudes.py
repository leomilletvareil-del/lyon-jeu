"""Trente altitudes connues pour controle.mjs : repères géodésiques du plan à 10 cm (points de canevas, au centimètre), jamais utilisés pour fabriquer le relief.
usage : altitudes.py   (lit /home/claude/raw/laser/pcrs/canevas.txt, extrait des fichiers PCRS)"""
import re, osm, shapely
from commun import *
from scipy.spatial import cKDTree
L = []; q = None
for l in open(LAS + 'pcrs/canevas.txt'):
    m = re.search(r'^(\d) .*<gml:pos>([\d.]+) ([\d.]+) ([\d.]+)<', l)
    if m: q = [int(m[1]), float(m[2]) - OX, OY - float(m[3]), float(m[4]), None]; L.append(q); continue
    m = re.search(r'immatriculation>([^<]+)<', l)
    if m and q: q[4] = m[1]
L = [q for q in L if q[3] > 150]; F = set(fins()); L = [q for q in L if secteur(q[1], q[2]) in F]; P = np.load(LAS + 'pcrs/points.npz')['p']; t = cKDTree(P[:, :2]); B = []
for q in L:
    v = t.query_ball_point(q[1:3], 5)
    if len(v) >= 4 and abs(np.median(P[v, 2]) + 168 - q[3]) < .25: B.append(q)                      # au niveau de la rue, pas sur un mur ni un toit
V = [(p['name'], g) for p, g in osm.lit('voies') if g.geom_type == 'LineString' and p.get('name') and 'highway' in p]; arbre = shapely.STRtree([g for _, g in V]); rng = np.random.default_rng(3); C = []
for a in range(2, 10):
    b = [q for q in B if q[0] == a]; pris = []
    for i in rng.permutation(len(b)):
        if all(math.hypot(b[i][1] - p[1], b[i][2] - p[2]) > 500 for p in pris): pris.append(b[i])
        if len(pris) == (4 if a in (3, 5, 7, 8, 9) else 3): break
    for q in pris: i = arbre.nearest(shapely.Point(q[1], q[2])); C.append(dict(nom=f'{a}e, {V[i][0]}'[:46], x=round(q[1], 2), z=round(q[2], 2), ngf=round(q[3], 3), repere=q[4], tolerance=.3))
json.dump(C, open(ICI + '/altitudes.json', 'w'), ensure_ascii=False, indent=0); print(len(L), 'repères,', len(B), 'au niveau du sol,', len(C), 'retenus')
