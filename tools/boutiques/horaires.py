"""Horaires d'ouverture relevés (OpenStreetMap) -> public/assets/boutiques/horaires.pk : json « horaires » { ho: [textes], l: [[x, z, nom réduit, indice], …] }
Lecture : src/boutiques/horaires.js. Remplacé au fur et à mesure par le registre de l'équipe DEVANTURES (champ `ho` de chaque local).   python3 tools/boutiques/horaires.py"""
import sys, os, re, json, pickle, unicodedata
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville')
from paquet import ecrit
com = pickle.load(open('/home/claude/raw/eq_boutiques/lieux/osm.pkl', 'rb'))[0]; sobre = lambda t: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', (t or '').lower()).encode('ascii', 'ignore').decode())
H, L = {}, []
for x, z, t in com:
    h, n = t.get('opening_hours'), t.get('name')
    if h and n and (t.get('shop') or t.get('craft') or t.get('office') or t.get('amenity') in ('restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'bank', 'pharmacy', 'nightclub', 'cinema', 'theatre', 'ice_cream', 'post_office') or t.get('tourism') == 'gallery') and len(sobre(n)) > 1: L.append([round(x), round(z), sobre(n), H.setdefault(h.strip(), len(H))])
print(len(L), 'commerces,', len(H), 'horaires distincts')
if __name__ == '__main__': ecrit(RAC + '/public/assets/boutiques/horaires.pk', {'horaires': (dict(ho=list(H), l=L), 'json.gz')})
