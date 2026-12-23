"""Mesure d'exactitude : pièces relevées dans les sources et pièces posées, secteur par secteur -> lignes « RUES » de docs/EXACTITUDE.md.
usage : exactitude.py [--ecrit]"""
import sys, os, glob, collections, pickle
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); import paquet
D = RAC + '/public/ville/sol/'; EQ = '/home/claude/raw/eq_rues/'; M = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0])); A = collections.Counter(); R = collections.Counter(); ns = 0; pla = pan = marche = bord = peint = 0
for f in glob.glob(D + 'm_*.pk'):
    m = paquet.lit(f)['meta']; ns += 1; pla += len(m['plaques']); pan += len(m['panneaux'])
    for t, s in m.get('compte', {}).items():
        for k, (a, b) in s.items(): M[t][k][0] += a; M[t][k][1] += b
for f in glob.glob(D + 'v_*.pk'):
    c = paquet.lit(f)['meta'].get('compte')
    if c: A.update(c['poses']); R.update(c['releves'])
for f in glob.glob(EQ + 'plan/*.pkl'): P = pickle.load(open(f, 'rb')); marche += len(P['escaliers']); bord += len(P['bordures'])
for f in glob.glob(EQ + 'peinture/*.pkl'): P = pickle.load(open(f, 'rb')); peint += len(P['r']) + len(P['p'])
def som(types, k): return sum(M[t][q][k] for t in types for q in M[t])
def pose(types, *src): return sum(M[t][q][1] for t in types for q in src)
nb = lambda v: f'{v:,}'.replace(',', ' '); pc = lambda a, b: f'{100 * a / max(b, 1):.0f} %'; L = []
def ligne(e, s, v, m): L.append(f'| RUES | {e} | {s} | {v} | {m} |')
inv = A['inventaire']; ligne('Arbres : place, essence, hauteur, couronne', 'inventaire de la Métropole, plan au 10 cm, OpenStreetMap, laser 2023', 'vrai ; essence déduite du voisin quand la source ne la dit pas (plan et laser)', f"{nb(inv)} arbres de l'inventaire posés sur {nb(R['inventaire'])} ({pc(inv, R['inventaire'])}), essence, hauteur et couronne officielles ; plus {nb(A['plan'])} du plan, {nb(A['osm'])} d'OpenStreetMap, {nb(A['laser'])} du laser ; 18 modèles pour toutes les essences (les rares sont approchées)")
la = ('candelabre', 'candelabre_double', 'mat_crosse', 'mat_place', 'console', 'mat_couronne'); ligne('Lampadaires', 'plan au 10 cm (candélabres levés), OpenStreetMap', 'place vraie ; modèle approché selon le quartier et la largeur de rue ; consoles de façade déduites là où rien n\'est levé', f"{nb(pose(la, 'plan', 'osm', 'photo'))} posés sur {nb(M['lampe']['plan'][0])} levés ; {nb(pose(la, 'deduit'))} consoles déduites ; modèles à vérifier sur les vues de rue")
b = ('banc', 'banc_droit', 'banc_pierre'); ligne('Bancs', 'OpenStreetMap et Métropole', 'place vraie, orientation vraie si connue, sinon déduite', f"{nb(som(b, 1))} sur {nb(M['banc']['osm'][0])} ({pc(som(b, 1), M['banc']['osm'][0])})")
for t, e, s in (('corbeille', 'Corbeilles', 'Métropole (nettoiement)'), ('arceau', 'Arceaux à vélos', 'Métropole'), ('velo_station', "Bornettes Vélo'v", 'Métropole (nombre de bornettes par station)'), ('abribus', 'Abris de bus', 'Métropole'), ('silo', 'Silos à verre', 'Métropole'), ('fontaine', 'Bornes-fontaines', 'Eau du Grand Lyon')):
    ligne(e, s, 'vrai', f"{nb(pose((t,), 'metropole'))} sur {nb(M[t]['metropole'][0])} ({pc(pose((t,), 'metropole'), M[t]['metropole'][0])})" + (f", plus {nb(pose((t,), 'osm'))} d'OpenStreetMap" if pose((t,), 'osm') else ''))
p = ('potelet', 'borne_pierre', 'borne_fonte'); ligne('Potelets et bornes', 'plan au 10 cm (cercles levés), OpenStreetMap', 'place vraie, taille d\'après le diamètre levé', f"{nb(pose(p, 'plan'))} du plan, {nb(pose(p, 'osm'))} d'OpenStreetMap")
ligne('Feux', 'OpenStreetMap (carrefours) et plan au 10 cm (poteaux)', 'vrai si un poteau est levé, sinon place déduite', f"{nb(M['feu']['plan'][1])} sur un vrai poteau, {nb(M['feu']['deduit'][1])} déduits")
ligne('Plaques de rue', 'OpenStreetMap (nom), façade d\'angle du plan', 'nom vrai, place déduite (angle de rue)', f'{nb(pla)} plaques')
ligne('Panneaux', 'OpenStreetMap (stop, cédez), sens uniques, zones 30 et 20 de la Métropole, places réservées', 'vrai ou déduit de la règle de circulation', f'{nb(pan)} panneaux')
ligne('Trottoirs, bordures, marches, murs', 'plan au 10 cm', 'vrai (polygones et altitudes levés)', f"{nb(marche)} marches posées une à une ; {nb(bord)} hauteurs de bordure mesurées")
ligne('Marquages au sol', 'photo aérienne 2023 à 5 cm', 'vrai là où la photo voit la chaussée ; rien d\'inventé sous les arbres et les véhicules', f'{nb(peint)} éléments relevés')
ligne('Sens de circulation', 'OpenStreetMap', 'vrai', 'tous les tronçons du réseau')
print(ns, 'secteurs'); print('\n'.join(L))
if '--ecrit' in sys.argv:
    f = RAC + '/docs/EXACTITUDE.md'; T = [l for l in open(f).read().split('\n') if not l.startswith('| RUES |')]; k = max(i for i, l in enumerate(T) if l.startswith('| ')) + 1; T[k:k] = L; open(f + '.tmp', 'w').write('\n'.join(T)); os.replace(f + '.tmp', f)
