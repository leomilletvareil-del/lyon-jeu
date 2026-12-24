"""Sources de toute la ville, préparées une fois pour toutes dans /home/claude/raw/ville/src/ (reprise possible, chaque fichier est écrit d'un coup) :
  bati/b_I_J_a.pkl   immeubles de la maquette de l'arrondissement a, rangés par secteur de 512 m (altitudes du jeu)
  osm.pkl            voies, noms des rues et des places, commerces et lieux, entrées, murs peints
  bdnb.pkl           fiches des bâtiments (année, niveaux, matériaux, volets, adresse)
  numeros.pkl        numéros de rue, au droit de la porte d'allée
  python3 tools/ville/sources.py [bati|osm|bdnb|numeros …]"""
import os, sys, json, pickle, glob, math, time, collections
import numpy as np, shapely
from shapely.geometry import shape
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
RAW = '/home/claude/raw/'; SRC = RAW + 'ville/src/'; OX, OY = 1842511.1137, 5174721.0176; Y0 = 168.; TX0, TZ0, COTE = -1280., -2176., 512.
T0 = time.time()
def dit(*a): print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)
def pose(p, o): t = p + '.tmp'; pickle.dump(o, open(t, 'wb'), protocol=4); os.replace(t, p)
def secteur_de(x, z): return int((x - TX0) // COTE), int((z - TZ0) // COTE)

def bati():
    d = SRC + 'bati/'; os.makedirs(d, exist_ok=True)
    for f in sorted(glob.glob(RAW + 'pkl/bati_*.pkl')):
        a = f[-5]; fait = f'{d}fait_{a}'
        if os.path.exists(fait) and float(open(fait).read() or 0) == os.path.getmtime(f): continue
        P = collections.defaultdict(list); n = 0
        for b in pickle.load(open(f, 'rb')):
            g = [s['rings'][0] for s in b['surfs'] if s['t'] == 'R'] or [s['rings'][0] for s in b['surfs']]
            if not g: continue
            for s in b['surfs']:
                for r in s['rings']: r[:, 1] -= Y0
            b['c'] = np.concatenate(g).mean(0); P[secteur_de(b['c'][0], b['c'][2])].append(b); n += 1
        for (I, J), L in P.items(): pose(f'{d}b_{I}_{J}_{a}.pkl', L)
        open(fait, 'w').write(str(os.path.getmtime(f))); dit('arrondissement', a, n, 'immeubles', len(P), 'secteurs'); del P

PUB = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian', 'primary_link', 'secondary_link', 'tertiary_link', 'steps', 'footway', 'path', 'cycleway', 'service', 'busway'}
AME = {'restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'bank', 'pharmacy', 'post_office', 'cinema', 'theatre', 'ice_cream', 'nightclub', 'library', 'clinic', 'dentist', 'doctors', 'veterinary', 'driving_school', 'police', 'bureau_de_change', 'marketplace', 'arts_centre', 'kindergarten', 'school', 'college', 'social_facility', 'community_centre', 'townhall'}
def osm():
    tr = Transformer.from_crs(4326, 3946, always_xy=True)
    def Q(c): X, Y = tr.transform(c[:, 0], c[:, 1]); return np.c_[np.asarray(X) - OX, -(np.asarray(Y) - OY)]
    voies, noms, lieux, entrees, murs = [], [], [], [], []; utile = ('"highway"', '"place"', '"leisure"', '"shop"', '"amenity"', '"tourism"', '"office"', '"craft"', '"entrance"')
    for l in open(RAW + 'osm/lyon_entier.geojsonseq', encoding='utf-8'):
        if not any(u in l for u in utile): continue
        f = json.loads(l.strip().lstrip('\x1e')); p = f['properties']; t = f['geometry']['type']; hw = p.get('highway'); g = None
        def geo():
            nonlocal g
            if g is None: g = shapely.transform(shape(f['geometry']), Q)
            return g
        if hw in PUB and t in ('LineString', 'Polygon', 'MultiPolygon') and p.get('tunnel') is None and p.get('indoor') != 'yes' and p.get('access') not in ('private', 'no') and p.get('service') not in ('driveway', 'parking_aisle') and p.get('covered') != 'yes' and p.get('layer', '0')[:1] != '-':
            voies.append(geo())
            if p.get('name') and t == 'LineString': noms.append((geo(), p['name'], hw))
        if (p.get('place') == 'square' or p.get('leisure') in ('park', 'garden')) and t != 'Point':
            voies.append(geo())
            if p.get('name') and p.get('place') == 'square': noms.append((geo(), p['name'], 'place'))
        cat = p.get('shop') or (p.get('amenity') if p.get('amenity') in AME else None) or ('hotel' if p.get('tourism') in ('hotel', 'hostel') else 'museum' if p.get('tourism') in ('museum', 'gallery') else None) or ('bureau:' + p['office'] if p.get('office') else None) or ('artisan:' + p['craft'] if p.get('craft') else None)
        if cat: c = geo().centroid; lieux.append(dict(x=float(c.x), z=float(c.y), nom=p.get('name'), cat=cat, cuisine=p.get('cuisine'), terrasse=p.get('outdoor_seating') == 'yes', num=p.get('addr:housenumber'), rue=p.get('addr:street') or p.get('contact:street'), vacant=cat == 'vacant', horaires=p.get('opening_hours')))
        if p.get('entrance') and t == 'Point': c = geo(); entrees.append((float(c.x), float(c.y), p['entrance']))
        if p.get('tourism') == 'artwork' and 'mural' in (p.get('artwork_type') or '') + (p.get('artwork_subject') or ''): c = geo().centroid; murs.append((float(c.x), float(c.y), p.get('name') or ''))
    pose(SRC + 'osm.pkl', dict(voies=voies, noms=noms, lieux=lieux, entrees=entrees, murs=murs)); dit(len(voies), 'voies', len(noms), 'noms', len(lieux), 'commerces et lieux', len(entrees), 'entrées', len(murs), 'murs peints')

def bdnb():
    import pyarrow as pa, pyarrow.parquet as pq, pyarrow.compute as pc
    B = RAW + 'bdnb/'; g = pq.read_table(B + 'batiment_groupe.parquet'); col = [c for c in g.column_names if 'geom' in c and 's_geom' not in c][0]; g = g.filter(pc.is_in(g['code_commune_insee'], pa.array([f'6938{k}' for k in range(1, 10)]))); fid = g['batiment_groupe_id'].to_pylist()
    t93 = Transformer.from_crs(2154, 3946, always_xy=True)
    def Q(c): X, Y = t93.transform(c[:, 0], c[:, 1]); return np.c_[np.asarray(X) - OX, -(np.asarray(Y) - OY)]
    geo = [shapely.from_wkb(v) if isinstance(v, (bytes, bytearray)) else shapely.from_wkt(v.split(';')[-1]) if v else None for v in g[col].to_pylist()]; ok = [i for i, a in enumerate(geo) if a is not None]; fid = [fid[i] for i in ok]; geo = [shapely.transform(geo[i], Q).buffer(0) for i in ok]; S = set(fid)
    def table(nom, cols): t = pq.read_table(B + nom + '.parquet', columns=['batiment_groupe_id'] + cols).to_pydict(); return {a: {c: t[c][i] for c in cols} for i, a in enumerate(t['batiment_groupe_id']) if a in S}
    pose(SRC + 'bdnb.pkl', dict(fid=fid, geo=geo, ffo=table('ffo_bat_69', ['nb_niveau', 'annee_construction', 'usage_niveau_1_txt', 'mat_mur_txt', 'mat_toit_txt', 'nb_log']), dpe=table('batiment_groupe_dpe_representatif_logement', ['type_fermeture', 'presence_balcon', 'type_materiaux_menuiserie']), adr=table('batiment_groupe_adresse', ['libelle_adr_principale_ban']))); dit(len(fid), 'fiches BDNB')

def numeros():
    L = []
    for f in json.load(open(RAW + 'officiel/couches/numeros.geojson'))['features']:
        p = f['properties']
        if f['geometry'] and (p.get('inseecommune') or '').startswith('6938') and p.get('numero'): x, y = f['geometry']['coordinates'][:2]; L.append((x - OX, -(y - OY), str(p['numero']).strip(), p.get('voie') or ''))
    pose(SRC + 'numeros.pkl', L); dit(len(L), 'numéros de rue')

if __name__ == '__main__':
    os.makedirs(SRC, exist_ok=True); q = sys.argv[1:]; F = dict(bati=bati, osm=osm, bdnb=bdnb, numeros=numeros)
    for k, f in F.items():
        if (k in q) or (not q and (k == 'bati' or not os.path.exists(f'{SRC}{k}.pkl'))): f()
