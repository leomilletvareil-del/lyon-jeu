"""Sources de l'équipe DEVANTURES, lues une fois et rangées dans /home/claude/raw/eq_devantures/ (15 s, aucun téléchargement).
  python3 tools/devantures/sources.py [osm|sirene|apidae|marches]
  lieux.pkl     tous les commerces, services et locaux vides d'OpenStreetMap à Lyon, avec la date de leur dernière correction et de leur dernier contrôle sur place
  sirene.pkl    { siret: (dénomination, enseigne, numéro, voie, NAF, création, mise à jour, employeur, x, z) }, établissements actifs
  apidae.pkl    restaurants, hôtels et boutiques de l'office du tourisme ; marches.pkl : marchés (polygone, jours)
Coordonnées du jeu : x = X - OX, z = -(Y - OY) en EPSG:3946."""
import os, sys, json, pickle, subprocess, time, re, unicodedata
import numpy as np, shapely, shapely.ops
from shapely.geometry import shape
from pyproj import Transformer
RAW = '/home/claude/raw/'; EQ = RAW + 'eq_devantures/'; OX, OY = 1842511.1137, 5174721.0176; TX0, TZ0, COTE = -1280., -2176., 512.
VERS = Transformer.from_crs(4326, 3946, always_xy=True)
def pose(p, o): pickle.dump(o, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p)
def lis(nom): return pickle.load(open(EQ + nom + '.pkl', 'rb'))
def jeu(c): X, Y = VERS.transform(c[:, 0], c[:, 1]); return np.c_[np.asarray(X) - OX, -(np.asarray(Y) - OY)]
def jeu46(c): return np.c_[c[:, 0] - OX, -(c[:, 1] - OY)]
def secteur_de(x, z): return int((x - TX0) // COTE), int((z - TZ0) // COTE)
def nu(s): return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9]', ' ', unicodedata.normalize('NFD', (s or '').lower().replace('œ', 'oe').replace('æ', 'ae')).encode('ascii', 'ignore').decode())).strip()
def ville():
    """contour de Lyon (9 arrondissements), coordonnées du jeu"""
    A = json.load(open(RAW + 'officiel/arrondissements.geojson')); return shapely.union_all([shapely.transform(shape(f['geometry']), jeu46).buffer(.5) for f in A['features']])

# ---------- rues et numéros écrits de cent façons -> une seule
ABR = {'av': 'avenue', 'ave': 'avenue', 'bd': 'boulevard', 'bld': 'boulevard', 'blvd': 'boulevard', 'boul': 'boulevard', 'pl': 'place', 'crs': 'cours', 'r': 'rue', 'q': 'quai', 'mte': 'montee', 'imp': 'impasse', 'all': 'allee', 'chem': 'chemin', 'che': 'chemin', 'rte': 'route', 'pass': 'passage', 'sq': 'square', 'st': 'saint', 'ste': 'sainte', 'dr': 'docteur', 'doc': 'docteur', 'gen': 'general', 'gal': 'general', 'mal': 'marechal', 'mar': 'marechal', 'pdt': 'president', 'pres': 'president', 'prof': 'professeur', 'pr': 'professeur', 'sgt': 'sergent', 'cdt': 'commandant', 'cap': 'capitaine', 'lt': 'lieutenant', 'col': 'colonel', 'ing': 'ingenieur', 'mgr': 'monseigneur', 'fbg': 'faubourg', 'esp': 'esplanade', 'gde': 'grande', 'gd': 'grand', 'gds': 'grands', 'pt': 'petit', 'pte': 'petite', 'arch': 'architecte'}
VIDES = {'de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'a', 'au', 'aux', 'et', 'en', 'sur'}
TYPES = {'rue', 'place', 'quai', 'cours', 'avenue', 'boulevard', 'montee', 'impasse', 'allee', 'chemin', 'route', 'passage', 'square', 'esplanade', 'galerie', 'petite', 'grande', 'ruelle', 'promenade', 'voie', 'pont', 'port', 'cour', 'villa', 'parvis', 'traverse', 'rond', 'chaussee', 'rampe', 'sentier', 'clos', 'jardin', 'espace', 'centre'}
TITRES = {'president', 'general', 'docteur', 'marechal', 'sergent', 'commandant', 'capitaine', 'lieutenant', 'colonel', 'professeur', 'monseigneur', 'ingenieur', 'abbe', 'pere', 'saint', 'sainte', 'architecte', 'frere', 'soeur', 'cardinal'}
def cle_rue(s):
    """« 12 RUE DU PDT EDOUARD HERRIOT » et « Rue Édouard Herriot » -> ('rue', ('edouard', 'herriot'))"""
    m = [ABR.get(t, t) for t in nu(s).split()]
    while m and re.fullmatch(r'\d+|bis|ter|quater|[a-d]', m[0]) and len(m) > 1 and not (m[0].isdigit() and len(m) > 1 and m[1] in ('mai', 'novembre', 'septembre', 'juin', 'mars', 'janvier', 'fevrier', 'avril', 'juillet', 'aout', 'octobre', 'decembre')): m = m[1:]
    t = m[0] if m and m[0] in TYPES else ''; r = [q for q in m[1 if t else 0:] if q not in VIDES]; c = [q for q in r if q not in TITRES] or r; return (t, tuple(c))
def meme_rue(a, b):
    """0 = rues différentes ; 1 = la même ; entre les deux : sans doute (prénom omis, abréviation)"""
    if not a or not b or not a[1] or not b[1]: return 0.
    A, B = set(a[1]), set(b[1]); q = len(A & B)
    if not q: return 0.
    s = 1. if A == B else .9 if (A <= B or B <= A) and a[1][-1] == b[1][-1] else .8 if a[1][-1] == b[1][-1] and len(a[1][-1]) > 4 and q >= min(len(A), len(B)) - 1 and q >= 1 and (len(A) == 1 or len(B) == 1 or q > 1) else 0.
    return s if a[0] == b[0] or not a[0] or not b[0] else s * .5
def cle_num(s):
    """« 12 bis », « 12B », « 12-14 » -> (12, 'b')"""
    m = re.match(r'\s*(\d+)\s*[-,;/]?\s*(bis|ter|quater|[a-hA-H])?\b', str(s or ''), re.I); return (int(m[1]), (m[2] or '').lower()[:1].replace('q', 'c')) if m else None

# ---------- OpenStreetMap
FILTRE = ['nwr/shop', 'nwr/amenity', 'nwr/office', 'nwr/craft', 'nwr/tourism', 'nwr/leisure', 'nwr/healthcare', 'nwr/disused:shop', 'nwr/disused:amenity', 'nwr/was:shop', 'nwr/was:amenity', 'nwr/was:office', 'nwr/was:craft', 'nwr/disused:office', 'nwr/disused:craft', 'nwr/abandoned:shop', 'nwr/club', 'nwr/street_vendor', 'nwr/building=kiosk', 'nwr/covered', 'nwr/indoor', 'nwr/tunnel=building_passage', 'nwr/arcade']
AME = {'restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'bank', 'pharmacy', 'post_office', 'cinema', 'theatre', 'ice_cream', 'nightclub', 'library', 'clinic', 'dentist', 'doctors', 'veterinary', 'driving_school', 'police', 'bureau_de_change', 'marketplace', 'arts_centre', 'kindergarten', 'school', 'college', 'social_facility', 'community_centre', 'townhall',
       'biergarten', 'food_court', 'hookah_lounge', 'lounge', 'coworking_space', 'music_school', 'language_school', 'dojo', 'studio', 'childcare', 'car_rental', 'money_transfer', 'internet_cafe', 'payment_centre', 'casino', 'gambling', 'events_venue', 'social_centre', 'training', 'prep_school', 'dancing_school', 'swingerclub', 'stripclub', 'crematorium', 'funeral_hall', 'motorcycle_rental', 'vehicle_inspection', 'animal_shelter', 'conference_centre'}
LOI = {'fitness_centre', 'escape_game', 'dance', 'amusement_arcade', 'bowling_alley', 'sauna', 'tanning_salon', 'adult_gaming_centre'}
SOIN = {'laboratory', 'physiotherapist', 'optometrist', 'audiologist', 'centre', 'alternative', 'podiatrist', 'psychotherapist', 'nurse', 'midwife', 'speech_therapist', 'yes', 'doctor', 'dentist', 'clinic', 'counselling'}
def categorie(p, pre=''):
    """mêmes clés que tools/ville/sources.py : shop, amenity, « bureau: », « artisan: »"""
    g = lambda k: p.get(pre + k); s, a = g('shop'), g('amenity')
    if s and s not in ('no', 'outpost', 'gas') and s != 'yes': return s.split(';')[0].strip() if ';' in s and s.split(';')[0].strip() not in ('gas',) else s.replace('convenience;gas', 'convenience')
    if a in AME: return a
    if g('tourism') in ('hotel', 'hostel', 'guest_house'): return 'hotel'
    if g('tourism') in ('museum', 'gallery'): return 'museum'
    if g('leisure') in LOI: return {'fitness_centre': 'fitness', 'dance': 'dancing_school'}.get(g('leisure'), g('leisure'))
    if g('craft') and g('craft') != 'no': return 'artisan:' + g('craft').split(';')[0].strip()
    if g('office') and g('office') != 'no': return 'bureau:' + g('office').split(';')[0].strip()
    if g('healthcare') in SOIN: return {'laboratory': 'laboratory', 'dentist': 'dentist', 'doctor': 'doctors', 'clinic': 'clinic', 'audiologist': 'hearing_aids'}.get(g('healthcare'), 'soin:' + g('healthcare'))
    if g('club'): return 'bureau:club'
    if s == 'yes': return 'yes'
    return None
def jour(v):
    m = re.match(r'\s*(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?', str(v or '')); return f"{m[1]}-{m[2] or '06'}-{m[3] or '15'}" if m and '2005' < m[1] < '2028' else None
def du_jour():
    """réponses d'Overpass (osm_neuf/*.json) -> objets GeoJSON, comme ceux de l'extrait"""
    vus = set()
    for n in ('commerces', 'lieux', 'fermes', 'passages'):
        for e in json.load(open(f'{EQ}osm_neuf/{n}.json', encoding='utf-8'))['elements']:
            k = (e['type'], e['id'])
            if k in vus: continue
            vus.add(k); p = dict(e.get('tags', {})); p.update({'@type': e['type'], '@id': e['id'], '@version': e['version'], '@timestamp': int(time.mktime(time.strptime(e['timestamp'], '%Y-%m-%dT%H:%M:%SZ')))}); pts = lambda g: [[q['lon'], q['lat']] for q in g if q]
            if e['type'] == 'node': g = dict(type='Point', coordinates=[e['lon'], e['lat']])
            elif e['type'] == 'way':
                c = pts(e.get('geometry', []))
                if len(c) < 2: continue
                g = dict(type='Polygon', coordinates=[c]) if c[0] == c[-1] and len(c) > 3 and not p.get('highway') else dict(type='LineString', coordinates=c)
            else:
                L = [pts(m['geometry']) for m in e.get('members', []) if m.get('geometry') and m.get('role') != 'inner']; L = [c for c in L if len(c) > 1]
                if not L: continue
                P = shapely.ops.polygonize([shapely.LineString(c) for c in L]); P = [q for q in P]; g = json.loads(shapely.to_geojson(shapely.union_all(P))) if P else dict(type='MultiPoint', coordinates=[c[0] for c in L])
            yield dict(properties=p, geometry=g)
def extrait():
    f, g = EQ + 'pois.osm.pbf', EQ + 'pois.geojsonseq'; t = '/tmp/devantures_filtre.txt'; open(t, 'w').write('\n'.join(FILTRE)); c = '/tmp/devantures_export.json'; json.dump(dict(attributes=dict(type=True, id=True, version=True, timestamp=True), linear_tags=True, area_tags=True, exclude_tags=[], include_tags=[]), open(c, 'w'))
    subprocess.run(['osmium', 'tags-filter', '-o', f, '--overwrite', '-e', t, RAW + 'osm/lyon_entier.osm.pbf'], check=True); subprocess.run(['osmium', 'export', '-c', c, '-f', 'geojsonseq', '-x', 'print_record_separator=false', '--overwrite', '-o', g, f], check=True)
    for l in open(g, encoding='utf-8'): yield json.loads(l)
    os.remove(g)
def osm():
    neuf = os.path.exists(EQ + 'osm_neuf/passages.json'); V = ville(); prep = V.buffer(25); shapely.prepare(prep); L, vus, T, PA, KI = [], {}, [], [], []
    for o in du_jour() if neuf else extrait():
        p = o['properties']; k = p['@type'][0] + str(p['@id'])
        if p.get('highway') and o['geometry']['type'] == 'LineString':      # passages couverts, traboules, allées de galeries
            ge = shapely.transform(shape(o['geometry']), jeu)
            if prep.contains(ge.centroid): PA.append(dict(nom=p.get('name'), genre=p['highway'], couvert=p.get('covered'), tunnel=p.get('tunnel'), dedans=p.get('indoor'), niveau=p.get('level'), arcade=p.get('covered') in ('arcade', 'colonnade') or p.get('arcade') == 'yes', ge=ge))
            continue
        if (p.get('building') == 'kiosk' or p.get('shop') == 'kiosk' or p.get('amenity') == 'kiosk') and o['geometry']['type'] != 'LineString':
            ge = shapely.transform(shape(o['geometry']), jeu)
            if prep.contains(ge.centroid): KI.append(dict(id=k, nom=p.get('name'), genre=p.get('shop') or p.get('amenity') or p.get('tourism') or 'kiosque', ge=ge, niveau=p.get('level'), horaires=p.get('opening_hours')))
        cat = categorie(p); etat = 'ouvert'
        if cat in ('vacant', 'bureau:vacant'): cat, etat = 'vacant', 'vide'
        if cat is None or cat == 'vacant':
            for pre in ('disused:', 'was:', 'abandoned:'):
                q = categorie(p, pre)
                if q and q != 'vacant': etat, anc = 'vide', q; break
            else: q = anc = None
            if cat is None and q is None:
                if p.get('leisure') == 'outdoor_seating' and o['geometry']['type'] != 'Point': T.append((shapely.transform(shape(o['geometry']), jeu), p.get('name')))
                continue
            if cat is None and any(p.get(k) for k in ('building',)) and not p.get('name') and o['geometry']['type'] != 'Point' and etat == 'vide': pass
            cat = 'vacant'
        else: anc = None
        ge = shapely.transform(shape(o['geometry']), jeu); c = ge if ge.geom_type == 'Point' else ge.representative_point() if ge.geom_type in ('Polygon', 'MultiPolygon') else ge.centroid
        if not prep.contains(c): continue
        if k in vus:                                              # un contour fermé sort deux fois (ligne et surface) : la surface est gardée
            if ge.geom_type in ('Polygon', 'MultiPolygon'): L[vus[k]].update(x=float(c.x), z=float(c.y), aire=ge)
            continue
        vus[k] = len(L); a = lambda *q: next((p[t] for t in q if p.get(t)), None)
        L.append(dict(id=k, x=float(c.x), z=float(c.y), nom=(a('name', 'brand', 'operator', 'short_name') if etat == 'ouvert' else None), cat=cat, etat=etat, ancien=(a('was:name', 'disused:name', 'old_name', 'name') if etat == 'vide' else a('was:name', 'old_name')), cat_avant=anc, marque=p.get('brand'), cuisine=p.get('cuisine'), terrasse=dict(yes=1, no=0).get(p.get('outdoor_seating'), 1 if p.get('outdoor_seating') else None), num=a('addr:housenumber', 'contact:housenumber'), rue=a('addr:street', 'contact:street', 'addr:place'), niveau=p.get('level'), dedans=p.get('indoor') or p.get('covered') if p.get('indoor') not in (None, 'no') else None, piece=p.get('room'),
                      siret=re.sub(r'\D', '', (a('ref:FR:SIRET') or '').split(';')[0]) or None, horaires=p.get('opening_hours'), maj=time.strftime('%Y-%m-%d', time.gmtime(p['@timestamp'])), version=p['@version'], vu=max([jour(p.get(q)) for q in ('check_date', 'survey:date', 'check_date:opening_hours', 'source:date', 'check_date:shop', 'check_date:amenity') if jour(p.get(q))], default=None), ouvre=jour(p.get('start_date') or p.get('opening_date')), site=a('website', 'contact:website', 'brand:website'), tel=bool(a('phone', 'contact:phone')), aire=ge if ge.geom_type in ('Polygon', 'MultiPolygon') else None, bati=p.get('building'), tabac=p.get('tobacco') == 'yes' or 'tobacco' in (p.get('shop') or ''), etages=p.get('building:levels'), enseigne_visible=p.get('name:signed'), autres=[v for v in {categorie({'shop': p.get('shop')}), categorie({'amenity': p.get('amenity')}), categorie({'craft': p.get('craft')}), categorie({'tourism': p.get('tourism')})} if v and v != cat], vendeur=p.get('street_vendor')))
    pose(EQ + 'lieux.pkl', L); pose(EQ + 'terrasses.pkl', T); pose(EQ + 'passages.pkl', PA); pose(EQ + 'kiosques.pkl', KI); print(len(PA), 'passages couverts,', len(KI), 'kiosques'); print(len(L), 'lieux,', sum(q['etat'] == 'vide' for q in L), 'locaux vides,', sum(bool(q['siret']) for q in L), 'avec SIRET,', len(T), 'terrasses dessinées ; dernière correction', max(q['maj'] for q in L))

# ---------- registre des établissements
def sirene():
    S = {}
    for a in range(1, 10):
        for f in json.load(open(f'{RAW}officiel/commerces/sirene_{a}.json'))['features']:
            p = f['properties']; g = f['geometry']; ad = (p['adresse'] or '').strip(); m = re.match(r'(\d+)\s*([A-H]|BIS|TER|QUATER)?\s+(.*)', ad); x, y = g['coordinates'][:2] if g else (None, None)
            S[p['siret']] = (p['denomination'] or '', p['enseigne'] or '', (m[1] + (' ' + m[2] if m[2] else '')) if m else None, m[3] if m else ad, p['activitenaf'] or '', p['datecreation'] or '', (p['datemaj'] or '')[:10], bool(p['employeur']), None if x is None else round(x - OX, 1), None if y is None else round(-(y - OY), 1), a)
    pose(EQ + 'sirene.pkl', S); print(len(S), 'établissements')

def apidae():
    L = []
    for f in json.load(open(RAW + 'officiel/commerces/apidae.json'))['features']:
        p = f['properties']
        if not f['geometry'] or not (p.get('insee') or '').startswith('6938'): continue
        x, y = f['geometry']['coordinates'][:2]; L.append(dict(id=p['id'], nom=p['nom'], type=p['type'], x=x - OX, z=-(y - OY), adr=(p.get('address') or {}).get('streetAddress'), ouvert=p.get('ouvertureenclair'), theme=p.get('theme'), descr=p.get('descrcourtfr')))
    pose(EQ + 'apidae.pkl', L); print(len(L), 'lieux touristiques')
def marches():
    L = []
    for f in json.load(open(RAW + 'officiel/commerces/marches.json'))['features']:
        p = f['properties']
        if not (p.get('insee') or '').startswith('6938'): continue
        L.append(dict(nom=p['nom'], jours=[p[j] for j in ('lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche')], aire=shapely.transform(shape(f['geometry']), jeu46), surface=p['surface']))
    pose(EQ + 'marches.pkl', L); print(len(L), 'marchés')
if __name__ == '__main__':
    os.makedirs(EQ, exist_ok=True); F = dict(osm=osm, sirene=sirene, apidae=apidae, marches=marches)
    for k in sys.argv[1:] or F: F[k]()
