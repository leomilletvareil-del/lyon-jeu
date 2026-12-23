"""Registre des vrais commerces de tout Lyon : OpenStreetMap (nom, métier, place, horaires, date de contrôle) croisé avec le registre officiel des établissements (fermetures, changements, adresses).
  python3 tools/devantures/registre.py construit      -> /home/claude/raw/eq_devantures/registre.pkl et registre.json (20 s)
Pour les autres outils :
  from registre import commerces, commerces_de         (voir docs/equipes/devantures.md)
Un commerce : { id, x, z, nom, cat, cuisine, terrasse, num, rue, h (7 jours, minutes), etat 'ouvert'|'vide', conf 'sur'|'probable'|'verifier', preuve (date), src, lieu 'rue'|'etage'|'galerie'|'cour', galerie, rang 1 boutique | 2 service avec vitrine | 3 bureau ou cabinet, siret, larg }"""
import os, sys, json, math, collections, functools
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sources import *
import horaires
CONTROLE = '2026-01-01'                                            # contrôlé sur place depuis moins d'un an : sûr
VIEUX = '2024-06-01'                                               # pas revu depuis : à vérifier
# ---------- noms
GEN = set('restaurant boulangerie patisserie cafe bar brasserie coiffure coiffeur salon pharmacie hotel lyon sarl sas sasu eurl sa snc sci scm selarl societe ste ets etablissements etablissement entreprise boutique maison le la les l de du des d au aux a et the by chez store shop france groupe compagnie cie rhone alpes presquile institut agence cabinet centre magasin atelier beaute optique immobilier immobiliere coiffure fleurs ecole auto pizza sushi burger kebab tacos hair barber barbershop food street resto comptoir table bistrot bistro epicerie alimentation presse tabac pressing garage location services service lyonnais lyonnaise saint mode vetements bijouterie formation sante medical dentaire laboratoire conseil'.split())
CHIFFRES = {'1': 'un', '2': 'deux', '3': 'trois', '4': 'quatre', '5': 'cinq', '7': 'sept'}
def _tri(s): s = f'  {s} '; return {s[i:i + 3] for i in range(len(s) - 2)}
@functools.lru_cache(maxsize=400000)
def _mots(s): n = nu(s); m = n.split(); return n, n.replace(' ', ''), tuple(m), frozenset(t for t in m if t not in GEN and len(t) > 1), _tri(n)
@functools.lru_cache(maxsize=400000)
def sim(a, b):
    """ressemblance de deux noms de commerce, 0 à 1"""
    A, B = _mots(a), _mots(b)
    if not A[1] or not B[1]: return 0.
    if A[1] == B[1]: return 1.
    s = 2 * len(A[4] & B[4]) / (len(A[4]) + len(B[4])); p, q = (A, B) if len(A[3]) <= len(B[3]) else (B, A)
    if p[3] and p[3] <= q[3]: s = max(s, .93 if len(max(p[3], key=len)) > 3 else .8)
    elif p[3] and q[3]:
        c = p[3] & q[3]
        if c and len(max(c, key=len)) > 4: s = max(s, .62 + .2 * len(c) / len(p[3]))
    if len(p[1]) > 4 and p[1] in q[1]: s = max(s, .85)
    return s
MIN = {'de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'a', 'sur', 'sous', 'd', 'l', 'by', 'of', 'the', 'and', 'chez', 'par', 'pour'}; SIGLE = re.compile(r"^(?:[A-Z]\.)+[A-Z]?\.?$|^[BCDFGHJKLMNPQRSTVWXZ]{2,5}$")
ACC = {}
def apprend_accents(L, S=None):
    """accents retrouvés d'après les noms d'OpenStreetMap et des rues : « epi » -> « épi » quand la forme accentuée domine"""
    C = collections.defaultdict(collections.Counter)
    for l in L:
        for t in re.findall(r"[^\W\d_]+", (l['nom'] or '') + ' ' + (l['rue'] or '')): C[nu(t)][t.lower()] += 1
    for k, c in C.items():
        t, n = c.most_common(1)[0]
        if nu(t) == k and t != k and ' ' not in k and n >= 2 and n > .6 * sum(c.values()): ACC[k] = t
def titre(s):
    """LES BONS VIVANTS -> Les Bons Vivants, L'EPI DE BLE -> L'Épi de Blé"""
    s = re.sub(r'\b(SARL|SASU?|EURL|SELARL|SNC|STE|SOCIETE|ETS|ETABLISSEMENTS?)\b\.?', ' ', s); s = re.sub(r'\s*\((?:FRANCE|LYON|RHONE)\)|\s+(?:FRANCE|RETAIL)$', '', s); m = s.split(); out = []
    def mot(q, seul): q = ACC.get(q.lower(), q.lower()); return q if len(q) == 1 and not seul else q[:1].upper() + q[1:]
    for k, t in enumerate(m): out.append(t if SIGLE.match(t) and len(m) < 3 else ACC.get(t.lower(), t.lower()) if k and t.lower() in MIN else '-'.join("'".join(mot(q, i == 0) for i, q in enumerate(v.split("'"))) for v in t.split('-')))
    return re.sub(r'^A (?=la |l\'|)', 'À ', ' '.join(out).strip(' -,')) if s.startswith('A ') else ' '.join(out).strip(' -,')
PERSONNE = re.compile(r'^\s*(M|MME|MLLE|MR|MM|MONSIEUR|MADAME)[ .]', re.I)
JUR = re.compile(r'\b(SCI|HOLDING|COPRO|COPROPRIETE|SYNDICAT|SDC|ASSOCIATION|ASSOC|INDIVISION|GROUPEMENT|SCCV|INVEST|INVESTISSEMENTS?|IMMOBILIER|PATRIMOINE|CONSEIL|CONSULTING|FINANCE|PARTICIPATIONS?|GESTION|SUCCESSION)\b')
VILLES = set('lyon confluence bellecour republique terreaux perrache partdieu vaise gerland monplaisir croixrousse brotteaux guillotiere saxe gambetta villeurbanne presquile centre jacobins cordeliers montchat bachut jeanmace part dieu croix rousse etatsunis vieux saint jean'.split())
def enseigne(l):
    """nom écrit sur la devanture : la marque seule quand OpenStreetMap ajoute la ville ou le quartier"""
    n = re.sub(r'\s+', ' ', (l['nom'] or '')).strip(); b = l['marque']
    if b and nu(b) and nu(n) != nu(b) and nu(n).startswith(nu(b) + ' ') and all(t in VILLES or t.isdigit() or t in MIN for t in nu(n)[len(nu(b)):].split()): return b.split(';')[0].strip()
    m = re.match(r'^(.{3,}?)\s*[-–|(,:]\s*(?:lyon|bellecour|part.?dieu|confluence|vaise|terreaux|vieux.lyon|presqu.?[îi]le|croix.rousse|villeurbanne)[^a-z]*(?:\d\w*)?\)?$', n, re.I); return (m[1] if m else re.sub(r'\s+Lyon(?:\s+\d(?:er|e|ème)?)?$', '', n) if len(n) > 9 and not re.match(r"(?i)^(les?|la|l'|hotel|hôtel|au|aux|de|école|musée|grand)\b", n) else n).strip()
# ---------- métiers
CABINET = {'doctors', 'dentist', 'clinic', 'social_facility', 'kindergarten', 'school', 'college', 'childcare', 'community_centre', 'social_centre', 'townhall', 'police', 'events_venue', 'conference_centre', 'dojo', 'studio', 'coworking_space', 'music_school', 'language_school', 'training', 'prep_school', 'dancing_school', 'arts_centre', 'animal_shelter', 'swingerclub', 'marketplace', 'storage_rental', 'crematorium', 'funeral_hall', 'library'}
VITRINE = {'bureau:estate_agent', 'bureau:insurance', 'bureau:travel_agent', 'bureau:employment_agency', 'bureau:property_management', 'bureau:travel_agency', 'bureau:moving_company', 'bureau:energy_supplier', 'bureau:telecommunication', 'bureau:financial_advisor', 'bureau:tutoring', 'bureau:personal_service', 'laboratory', 'veterinary', 'driving_school', 'soin:optometrist', 'soin:podiatrist', 'bureau:visa', 'bureau:political_party', 'bureau:financial', 'bureau:credit_broker', 'bureau:courier', 'car_rental', 'escape_game', 'fitness', 'theatre', 'museum', 'cinema'}
def rang(c): return 3 if c in CABINET or c.startswith(('soin:', 'bureau:')) and c not in VITRINE else 2 if c in VITRINE or c.startswith('artisan:') and c.split(':')[1] in ('builder', 'plumber', 'electrician', 'hvac', 'cleaning', 'painter', 'carpenter', 'joiner', 'gardener', 'roofer', 'construction', 'metal_construction', 'insulation', 'tiler', 'stonemason', 'plasterer') else 1
NOMS_NUS = {'doctors': 'Cabinet médical', 'dentist': 'Cabinet dentaire', 'clinic': 'Centre médical', 'bureau:lawyer': 'Avocats', 'bureau:notary': 'Notaires', 'bureau:architect': 'Architectes', 'bureau:accountant': 'Experts-comptables', 'bureau:therapist': 'Cabinet', 'bureau:politician': 'Permanence', 'soin:physiotherapist': 'Kinésithérapeutes', 'soin:psychotherapist': 'Cabinet', 'soin:nurse': 'Cabinet infirmier', 'soin:midwife': 'Sages-femmes', 'soin:speech_therapist': 'Orthophonistes', 'soin:podiatrist': 'Pédicure-podologue', 'soin:alternative': 'Cabinet', 'soin:doctor': 'Cabinet médical', 'soin:counselling': 'Cabinet', 'soin:yes': 'Cabinet'}
COLLECTIF = re.compile(r'\b(cabinet|centre|maison|clinique|laboratoire|institut|office|agence|atelier|studio|espace|pole|dentaire|medical|sante|groupe|association|notaires|avocats|architectes|architecture|ortho|kine|imagerie|radiologie|planning|dentego|dentylis)\b')
def nom_affiche(l, c):
    """jamais le nom d'une personne : un cabinet porte son métier, sauf s'il a un vrai nom d'établissement"""
    if c in NOMS_NUS and not COLLECTIF.search(nu(l['nom'])): return NOMS_NUS[c]
    return enseigne(l)
# NAF tenus dans un local de rue (le reste du registre : sièges, holdings, vente en ligne, travail à domicile)
NAF_RUE = {'56.10A': 'restaurant', '56.10C': 'fast_food', '56.30Z': 'bar', '10.71C': 'bakery', '10.71B': 'bakery', '10.71D': 'pastry', '47.24Z': 'bakery', '96.02A': 'hairdresser', '96.02B': 'beauty', '96.04Z': 'massage', '47.71Z': 'clothes', '47.72A': 'shoes', '47.72B': 'leather', '47.73Z': 'pharmacy', '47.74Z': 'medical_supply', '47.75Z': 'cosmetics', '47.76Z': 'florist', '47.77Z': 'jewelry', '47.78A': 'optician', '47.78C': 'gift', '47.79Z': 'second_hand', '47.11A': 'frozen_food', '47.11B': 'convenience', '47.11C': 'convenience', '47.11D': 'supermarket', '47.11F': 'supermarket', '47.19B': 'variety_store', '47.21Z': 'greengrocer', '47.22Z': 'butcher', '47.23Z': 'seafood', '47.25Z': 'alcohol', '47.26Z': 'tobacco', '47.29Z': 'deli', '47.41Z': 'computer', '47.42Z': 'mobile_phone', '47.43Z': 'hifi', '47.51Z': 'fabric', '47.52A': 'hardware', '47.53Z': 'carpet', '47.54Z': 'appliance', '47.59A': 'furniture', '47.59B': 'houseware', '47.61Z': 'books', '47.62Z': 'newsagent', '47.63Z': 'music', '47.64Z': 'sports', '47.65Z': 'toys', '95.12Z': 'mobile_phone', '95.23Z': 'shoe_repair', '95.25Z': 'jewelry', '95.29Z': 'sewing', '96.01B': 'laundry', '96.03Z': 'funeral_directors', '64.19Z': 'bank', '68.31Z': 'bureau:estate_agent', '79.11Z': 'travel_agency', '66.22Z': 'bureau:insurance', '85.53Z': 'driving_school', '55.10Z': 'hotel', '45.20A': 'car_repair', '45.40Z': 'motorcycle', '77.11A': 'car_rental', '10.13B': 'butcher', '10.82Z': 'chocolate', '32.12Z': 'jewelry', '93.13Z': 'fitness', '78.20Z': 'bureau:employment_agency', '47.42Z ': 'mobile_phone', '53.10Z': 'post_office', '86.90B': 'laboratory', '75.00Z': 'veterinary', '56.21Z': 'deli', '47.41Z ': 'computer'}
FAMILLE = {k: f for f, s in dict(manger='restaurant fast_food bar pub cafe nightclub ice_cream food_court hookah_lounge lounge biergarten bakery pastry deli tea coffee', vetir='clothes shoes leather bag fashion_accessories tailor second_hand jewelry watches fabric sewing boutique charity artisan:tailor artisan:dressmaker artisan:shoemaker shoe_repair', beaute='hairdresser beauty cosmetics perfumery massage tattoo piercing hairdresser_supply', bouche='bakery pastry butcher seafood cheese deli greengrocer convenience supermarket alcohol wine chocolate confectionery tea coffee frozen_food spices pasta food farm grocery dairy health_food', maison='furniture interior_decoration houseware kitchen lighting bed carpet curtain household_linen doityourself hardware appliance paint antiques art frame craft gift bathroom_furnishing', culture='books stationery newsagent music musical_instrument toys games video_games photo camera art gift tobacco kiosk collector anime model', sante='pharmacy optician hearing_aids medical_supply laboratory doctors dentist clinic', argent='bank bureau_de_change bureau:insurance bureau:estate_agent travel_agency bureau:travel_agent bureau:employment_agency bureau:property_management').items() for k in s.split()}
FAMILLES = collections.defaultdict(set)
for f, s in dict(manger='restaurant fast_food bar pub cafe nightclub ice_cream food_court hookah_lounge lounge biergarten bakery pastry deli tea coffee', vetir='clothes shoes leather bag fashion_accessories tailor second_hand jewelry watches fabric sewing boutique charity artisan:tailor artisan:dressmaker artisan:shoemaker shoe_repair outdoor sports', beaute='hairdresser beauty cosmetics perfumery massage tattoo piercing hairdresser_supply', bouche='bakery pastry butcher seafood cheese deli greengrocer convenience supermarket alcohol wine chocolate confectionery tea coffee frozen_food spices pasta food farm grocery dairy health_food', maison='furniture interior_decoration houseware kitchen lighting bed carpet curtain household_linen doityourself hardware appliance paint antiques art frame craft gift bathroom_furnishing tableware candles', culture='books stationery newsagent music musical_instrument toys games video_games photo camera art gift tobacco kiosk collector anime model', sante='pharmacy optician hearing_aids medical_supply laboratory doctors dentist clinic', argent='bank bureau_de_change bureau:insurance bureau:estate_agent travel_agency bureau:travel_agent bureau:employment_agency bureau:property_management').items():
    for k in s.split(): FAMILLES[k].add(f)
NAF_MUETS = {'81.10Z', '68.20A', '68.20B', '64.20Z', '94.11Z', '94.20Z', '84.11Z', '41.10A', '41.10D', '68.32A', '66.30Z', '70.10Z'}      # copropriétés, bailleurs, holdings : jamais une boutique, sauf nom identique
def compatible(c, naf): k = NAF_RUE.get(naf); return bool(k) and (k == c or bool(FAMILLES[k] & FAMILLES[c]))
def ecart(a, b): return math.hypot(a[0] - b[0], a[1] - b[1])

def construit():
    from scipy.spatial import cKDTree
    L, S = lis('lieux'), lis('sirene'); apprend_accents(L); T = {s: q for s, q in S.items() if q[8] is not None}; cles = list(T); arbre = cKDTree(np.array([[T[s][8], T[s][9]] for s in cles])); bilan = collections.Counter(); pris = {}
    for l in L:
        if l['siret'] and l['siret'] in S: pris.setdefault(l['siret'], l['id'])
    R = []
    for l in L:
        r = dict(id=l['id'], x=round(l['x'], 2), z=round(l['z'], 2), etat=l['etat'], src='osm', rang=rang(l['cat']), preuve=max(l['vu'] or '', l['maj']), vu=l['vu'], num=l['num'], rue=l['rue'], conf='probable'); c = l['cat']
        if l['etat'] == 'vide':
            r.update(nom=None, cat='vacant', avant=l['ancien'], conf='sur' if r['preuve'] >= VIEUX else 'probable', rang=1)
            if l['cat_avant'] and rang(l['cat_avant']) == 3: r['rang'] = 3
            R.append(r); bilan['vide (relevé)'] += 1; continue
        r.update(nom=nom_affiche(l, c), cat=c, cuisine=l['cuisine'], terrasse=l['terrasse'])
        if l['marque']: r['marque'] = l['marque']
        h = horaires.lit(l['horaires'])
        if h: r['h'] = h; r['ho'] = horaires.osm(h)
        s = l['siret']; q = S.get(s) if s else None
        if q is None:                                          # le même commerce sous un autre numéro ? (cession, réorganisation, SIRET ancien ou absent)
            best = (.0, None)
            for i in arbre.query_ball_point([l['x'], l['z']], 45):
                k = cles[i]; e = T[k]
                if k in pris and pris[k] != l['id']: continue
                m = max(sim(l['nom'] or '', e[1]) if e[1] else 0, sim(l['nom'] or '', e[0]) if not PERSONNE.match(e[0]) else 0, sim(l['marque'], e[1] or e[0]) if l['marque'] else 0)
                if m < .7 or not (m > .92 or compatible(c, e[4])) or (e[4] in NAF_MUETS or JUR.search(e[0]) and not e[1]) and m < .97: continue
                m += .05 * compatible(c, e[4]) + .03 * (e[7] is True) - .004 * ecart((l['x'], l['z']), (e[8], e[9]))
                if m > best[0]: best = (m, k)
            if best[1]: q = S[best[1]]; r['siret'] = best[1]; pris[best[1]] = l['id']; bilan['retrouvé au registre par le nom' + (' (SIRET absent)' if s else '')] += 1
        else: r['siret'] = s
        if q is not None: r['conf'] = 'sur'; r['adr'] = (q[2], q[3]); r['registre'] = q[6]; bilan['au registre'] += 1
        else:
            r['conf'] = 'sur' if (l['vu'] or '') >= CONTROLE else 'probable' if r['preuve'] >= VIEUX else 'verifier'
            if s: r['siret_disparu'] = s; bilan['SIRET disparu, ' + ('contrôlé depuis' if (l['vu'] or '') >= CONTROLE else 'récent' if r['preuve'] >= VIEUX else 'ancien')] += 1
        for a, b in (('niveau', 'niveau'), ('dedans', 'dedans'), ('piece', 'piece'), ('tabac', 'tabac'), ('ouvre', 'ouvre'), ('vendeur', 'vendeur'), ('bati', 'bati')):
            if l[a]: r[b] = l[a]
        if l['aire'] is not None: r['aire'] = l['aire']
        if l['autres']: r['autres'] = l['autres']
        R.append(r)
    niveaux(R, L); suites(R, S, pris, bilan); ajouts(R, S, pris, bilan); print(dict(bilan)); return R, L, S, pris

# ---------- étages, centres commerciaux
def etages(v):
    """« 0;1 », « -1 », « 1-3 » -> {0, 1}"""
    out = set()
    for p in re.split(r'[;,]', str(v or '')):
        m = re.fullmatch(r'\s*(-?\d+(?:\.\d+)?)\s*(?:-\s*(-?\d+(?:\.\d+)?))?\s*', p)
        if m: a = float(m[1]); b = float(m[2]) if m[2] else a; out |= {a, b} | {float(k) for k in range(math.ceil(min(a, b)), math.floor(max(a, b)) + 1)}
    return out
HALLES = [('Westfield La Part-Dieu', 'Part-Dieu'), ('Pôle de Commerces et de Loisirs Confluence', 'Confluence'), ('Halles de Lyon Paul Bocuse', 'Halles Paul-Bocuse'), ('Cour Oxygène', 'Cour Oxygène'), ('Centre commercial Champvert', None), ('Grand Hôtel-Dieu', None)]
def niveaux(R, L):
    """lieu : 'rue', 'etage' (premier étage, sous-sol) ou 'galerie' (dans un centre commercial ou des halles), avec le nom du lieu"""
    G = [(l['aire'], l['nom']) for l in L if l['aire'] is not None and l['etat'] == 'ouvert' and (l['cat'] in ('mall', 'department_store') or l['cat'] == 'marketplace' and l['bati'])]
    for q, _ in G: shapely.prepare(q)
    for r in R:
        g = next((n for q, n in G if n and shapely.contains_xy(q, r['x'], r['z']) and nu(n) != nu(r.get('nom'))), None); e = etages(r.get('niveau')); haut = bool(e) and not any(-.6 < v < .6 for v in e)
        if r.get('cat') in ('mall', 'marketplace') and r['etat'] == 'ouvert' and r['cat'] == 'mall': r['lieu'] = 'galerie'; continue
        if g and nu(g) not in ('grand hotel dieu', 'centre commercial champvert'): r.update(lieu='galerie', galerie=g)
        elif haut: r['lieu'] = 'etage'
        elif r.get('dedans') and r.get('dedans') != 'no' and g is None and r.get('piece'): r['lieu'] = 'galerie'
        if g and nu(g) == 'grand hotel dieu': r['galerie'] = 'Grand Hôtel-Dieu'
# ---------- changements d'exploitant vus au registre et pas encore sur la carte
def nom_registre(q):
    """enseigne déclarée, sinon raison sociale si elle ressemble à une enseigne, sinon None ; jamais une personne"""
    if q[1] and not PERSONNE.match(q[1]) and not re.search(r'RAYON CONCEDE|STAND|\bCSE\b|COMITE', q[1]): return titre(re.split(r' - | / ', q[1])[0] if len(q[1]) > 32 else q[1])
    d = q[0]
    if PERSONNE.match(d) or JUR.search(d) or re.search(r'\d', d) or len(d) > 34: return None
    if re.match(r"^(LE|LA|LES|L'|AU|AUX|A L|CHEZ|MON|MA|MES|O'|DU|MISTER|MAISON) ?", d) or re.search(r'BOULANG|PATISS|PHARMAC|CAFE|RESTAU|COIFF|SALON|EPICERI|TABAC|PIZZ|OPTIQ|FLEUR|BOUCHER|BRASSERIE|BISTRO|FROMAG|CAVE|KEBAB|BURGER|SUSHI|HOTEL|TRAITEUR|LIBRAIRIE|BIJOU|BARBER|INSTITUT|PRESSING|LAVERIE|GARAGE|AUTO ECOLE|CHOCOLAT|CORDONN|RETOUCH|BOUTIQUE|BAR\b', d): return titre(d)
    return None
def suites(R, S, pris, bilan):
    from scipy.spatial import cKDTree
    E = {s: q for s, q in S.items() if q[4] in NAF_RUE and s not in pris and q[8] is not None}; k = list(E); T = cKDTree(np.array([[E[s][8], E[s][9]] for s in k])); J = []
    for r in R:
        perdu = r['etat'] == 'ouvert' and r.get('siret_disparu') and not r.get('siret') and r['rang'] < 3; vide = r['etat'] == 'vide'
        if not perdu and not vide: continue
        for i in T.query_ball_point([r['x'], r['z']], 14):
            q = E[k[i]]; c = compatible(r['cat'], q[4]) if perdu else True
            if not c or q[5] <= (r['vu'] or r['preuve'] if perdu else r['preuve']) and (vide or not q[1] or q[5] < '2020'): continue
            if vide and not (q[7] and (q[1] or nom_registre(q))): continue
            n = nom_registre(q); J.append(((0 if q[5] > r['preuve'] else 1) + (0 if q[1] else .6) + (0 if q[7] else .3) + ecart((r['x'], r['z']), (q[8], q[9])) / 14, r['id'], k[i], n))
    vus, ids = set(), {r['id']: r for r in R}
    for _, i, s, n in sorted(J, key=lambda t: t[:3]):
        if i in vus or s in pris: continue
        r, q = ids[i], S[s]; vus.add(i); pris[s] = i
        if r['etat'] == 'vide': r['piste'] = (n, metier_registre(q[4], n), q[5]); pris.pop(s, None); bilan['local vide, repreneur possible au registre (à voir sur photo)'] += 1; continue      # essayé sur la carte de juin, jugé sur celle de décembre : le nom n'est juste que 2 fois sur 9
        r['siret'] = s; r['adr'] = (q[2], q[3])
        if q[1] and n and sim(n, r['nom'] or '') < .6 and q[5] > r['preuve']: r.update(avant=r['nom'], nom=n, src='registre', preuve=q[5], conf='verifier', cat=r['cat'] if metier_registre(q[4], n) == NAF_RUE[q[4]] and compatible(r['cat'], q[4]) else metier_registre(q[4], n)); r.pop('h', None); r.pop('ho', None); r.pop('marque', None); bilan['enseigne changée depuis (registre)'] += 1
        elif q[1] and n and sim(n, r['nom'] or '') < .6: r.update(conf='verifier', autre=n); bilan['autre enseigne au registre, à vérifier'] += 1
        else: r['conf'] = 'probable'; bilan['repreneur, enseigne sans doute gardée'] += 1
    for r in R:                                                # SIRET disparu, personne n'est passé depuis longtemps : à voir sur photo. (Essayé : les déclarer fermés n'était juste que 3 fois sur 22, garder l'ancien nom 10 fois sur 22.)
        if r['etat'] == 'ouvert' and r.get('siret_disparu') and not r.get('siret') and r['preuve'] < VIEUX and r['rang'] < 3: r['conf'] = 'verifier'; r['ferme_peut_etre'] = 1; bilan['fermé peut-être'] += 1
PAR_NOM = [(re.compile(m), c) for m, c in ((r'\bzoo\b|animal|croquette|canin|toutou', 'pet'), (r'laderach|chocolat|praline', 'chocolate'), (r'pizz', 'restaurant'), (r'barber|barbier|coiff', 'hairdresser'), (r'\bspa\b|massage', 'massage'), (r'ongle|nail', 'beauty'), (r'tatou|tattoo|\bink\b', 'tattoo'), (r'vap(e|o|st)|cigarette', 'e-cigarette'), (r'\bcbd\b|chanvre', 'cannabis'), (r'librairie|livres', 'books'), (r'fromag', 'cheese'), (r'\bcaves?\b|\bvins?\b', 'wine'), (r'glace|gelat', 'ice_cream'), (r'velo|cycle', 'bicycle'), (r'lingerie', 'clothes'), (r'galerie', 'art'), (r'audition', 'hearing_aids'), (r'boucherie', 'butcher'), (r'poissonnerie|ecailler', 'seafood'), (r'primeur|fruits', 'greengrocer'), (r'cafe|coffee', 'cafe'), (r'brasserie', 'restaurant'), (r'tacos|kebab|burger|naan|poke|bagel|sandwich', 'fast_food'))]
def metier_registre(naf, nom):
    k = NAF_RUE[naf]; n = nu(nom); c = next((c for m, c in PAR_NOM if m.search(n)), None); return c if c and (FAMILLES[c] & FAMILLES[k] or naf in ('47.76Z', '47.78C', '47.79Z', '47.29Z', '96.04Z', '47.25Z', '10.71D', '10.71C', '47.24Z', '47.59B')) else k
STRICT = {'56.10A', '56.10C', '56.30Z', '10.71C', '47.24Z', '96.02A', '96.02B', '47.71Z', '47.72A', '47.72B', '47.73Z', '47.75Z', '47.76Z', '47.77Z', '47.78A', '47.11B', '47.11C', '47.11D', '47.21Z', '47.22Z', '47.23Z', '47.25Z', '47.26Z', '47.29Z', '47.42Z', '47.59A', '47.59B', '47.61Z', '47.62Z', '47.64Z', '47.65Z', '95.23Z', '96.01B', '64.19Z', '68.31Z', '79.11Z', '66.22Z', '85.53Z', '10.71D', '10.82Z', '47.74Z', '75.00Z', '96.04Z', '47.78C', '53.10Z', '95.12Z', '47.79Z', '47.51Z', '47.41Z'}
def ajouts(R, S, pris, bilan):
    """établissements du registre sans pareil dans OpenStreetMap. rang 1 : ouvert depuis juin 2026, ou enseigne et salariés ; rang 4 : de quoi nommer une vitrine vue sur la photo et restée sans nom"""
    from scipy.spatial import cKDTree
    O = [r for r in R if r['etat'] == 'ouvert' and r['rang'] < 3]; T = cKDTree(np.array([[r['x'], r['z']] for r in O])); foule = collections.Counter((q[2], q[3]) for q in S.values() if q[4] in STRICT)
    G = shapely.union_all([r['aire'].simplify(1).buffer(15) for r in R if r.get('cat') == 'mall' and r.get('aire') is not None]); shapely.prepare(G); vus = collections.defaultdict(list)
    for s, q in S.items():
        if s in pris or q[4] not in STRICT or q[8] is None or not q[2] or PERSONNE.match(q[0]) and not q[1]: continue
        if foule[q[2], q[3]] > 14 or shapely.contains_xy(G, q[8], q[9]): bilan['registre : adresse d’un centre commercial'] += 1; continue
        c = NAF_RUE[q[4]]; pres = [O[i] for i in T.query_ball_point([q[8], q[9]], 24) if compatible(O[i]['cat'], q[4]) and (not O[i].get('siret') or ecart((q[8], q[9]), (O[i]['x'], O[i]['z'])) < 9 or sim(O[i].get('nom') or '', q[1] or q[0]) > .6)]; n = nom_registre(q); c = metier_registre(q[4], n) if n else c
        if pres: bilan['registre : même métier au même endroit (déjà là)'] += 1; continue
        fort = bool(q[1] and n and (q[7] or q[5] >= '2026-09-01')); r = dict(id='S' + s, x=q[8], z=q[9], etat='ouvert', src='registre', rang=1 if fort else 4, preuve=q[5], vu=None, num=q[2], rue=q[3], adr=(q[2], q[3]), conf='probable' if fort and q[7] and q[5] >= '2024' else 'verifier', nom=n, cat=c, cuisine=None, terrasse=None, siret=s, flou=1)
        if any(sim(o.get('nom') or '', n or '') > .85 for o in vus[q[2], q[3]]): continue
        vus[q[2], q[3]].append(r); R.append(r); bilan['registre : ajoutés' if fort else 'registre : en réserve'] += 1
if __name__ == '__main__':
    R, L, S, pris = construit(); pose(EQ + 'registre.pkl', dict(commerces=R)); C = collections.Counter((r['etat'], r['conf'], r['rang']) for r in R); print(sorted(C.items())); print(collections.Counter((r.get('lieu', 'rue'), r.get('galerie')) for r in R).most_common(20)); import random; random.seed(3)
    for t in ('registre',): [print('  ', r.get('avant'), '->', r['nom'], r['cat'], r['adr'], r['preuve'], r['conf'], r['rang']) for r in random.sample([r for r in R if r['src'] == t and not r.get('flou')], 30)]; [print('  +', r['nom'], r['cat'], r['adr'], r['preuve'], r['conf'], r['rang']) for r in random.sample([r for r in R if r.get('flou') and r['rang'] == 1], 25)]; [print('  ?', r['nom'], r['cat'], r['adr'], r['preuve'], r['conf'], S[r['siret']][0]) for r in random.sample([r for r in R if r.get('flou') and r['rang'] == 4], 25)]
