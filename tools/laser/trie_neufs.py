"""Range les immeubles que la maquette 2018 ne connaît pas : vraiment nouveaux dans Lyon, communes voisines (hors: 1) ou monuments dessinés à part (mo: clé).
usage : trie_neufs.py     complète raw/laser/neufs/I_J.json et réunit raw/laser/neufs/liste.json (les nouveaux de Lyon, du plus haut au plus bas)"""
import glob, shapely
from shapely.geometry import Point, Polygon
from commun import *
A = arrondissements(); shapely.prepare(A); M = []
for f in ('public/ville/monuments/emprises.json',):
    if os.path.exists(f'{RAC}/{f}'): M = [(e['cle'], Polygon(e['polygone']).buffer(4)) for e in json.load(open(f'{RAC}/{f}')) if e.get('genre') != 'pont' and len(e.get('polygone') or []) > 2]
L = []; n = [0, 0, 0]
for f in glob.glob(LAS + 'neufs/*_*.json'):
    d = json.load(open(f)); s = os.path.basename(f)[:-5]
    for q in d['neufs']:
        p = Point(q['x'], q['z']); q.pop('hors', None); q.pop('mo', None); m = next((c for c, e in M if e.contains(p)), None)
        if not A.contains(p): q['hors'] = 1; n[0] += 1
        elif m: q['mo'] = m; n[1] += 1
        else: n[2] += 1; L.append(dict(q, secteur=s))
    ecrit_json(f, d)
L.sort(key=lambda q: -q['h']); ecrit_json(LAS + 'neufs/liste.json', L); print(n[2], 'nouveaux dans Lyon,', n[0], 'dans les communes voisines,', n[1], 'monuments ; plus de 100 m2 :', sum(q['aire'] > 100 for q in L), '; les plus hauts :', [(q['nom'], q['h'], q['aire'], q['secteur']) for q in L[:16]])
