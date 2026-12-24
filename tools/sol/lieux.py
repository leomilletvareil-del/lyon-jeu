"""Lieux repris à la main d'après la photo aérienne 2023 : surfaces que ni le plan topographique ni OpenStreetMap ne donnent.
surfaces(I, J) -> [(matière, polygone)], prioritaires sur tout le reste (plan.py, a_priori)."""
import shapely, shapely.affinity as af
from shapely.geometry import Polygon, LineString, Point, box
X0, Z0, C = -1280, -2176, 512
def _bellecour():
    b = lambda L: [(-175 + a / 5, -140 + c / 5) for a, c in L]                # pixels de la vue (x -175, z -140, 0,2 m)
    ouest = Polygon(b([(487, 283), (1012, 480), (1000, 610), (966, 742), (893, 905), (520, 775), (345, 715), (312, 640), (305, 600), (365, 470), (440, 380)]))   # grand parvis : enrobé rouge
    est = Polygon(b([(1012, 480), (1480, 640), (1490, 690), (1520, 740), (1420, 1110), (1180, 1040), (893, 905), (966, 742), (1000, 610)]))                      # gore (sable rouge de Villefranche)
    diag = LineString(b([(905, 918), (960, 903), (1100, 862), (1290, 795), (1440, 728), (1510, 688)])).buffer(2.7)
    allee = Polygon(b([(757, 898), (838, 925), (742, 1185), (655, 1158)]))
    statue = Polygon(b([(893, 600), (985, 628), (950, 738), (858, 712)]))
    return [('dalles', statue), ('asphalte', diag), ('asphalte', ouest), ('asphalte', allee), ('gore', est.difference(diag))]
LIEUX = [_bellecour]
def surfaces(I, J):
    s = box(X0 + I * C - 50, Z0 + J * C - 50, X0 + I * C + C + 50, Z0 + J * C + C + 50); return [(m, g.intersection(s)) for f in LIEUX for m, g in f() if g.intersects(s)]
OBJETS = [('mat_couronne', x, z, 0.) for x, z in ((-73.0, 13.0), (-31.0, 29.0), (9.0, 43.6), (113.0, 18.0), (52.4, 59.6))]                       # grands mâts de Bellecour, relevés sur la photo 2023
def objets(I, J): return [o for o in OBJETS if X0 + I * C <= o[1] < X0 + I * C + C and Z0 + J * C <= o[2] < Z0 + J * C + C]
def exclus():
    """emprises où nous ne posons ni arbre, ni mur, ni mobilier : sites modelés par l'équipe MONUMENTS (théâtres romains)"""
    import json, os
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/ville/monuments/emprises.json'); L = []
    if os.path.exists(f):
        d = json.load(open(f))
        for k, e in (d.items() if isinstance(d, dict) else enumerate(d)):
            if not isinstance(e, dict) or e.get('genre') != 'site': continue
            for c in e.get('contours') or ([e['contour']] if e.get('contour') else []):
                try: q = Polygon([p[:2] for p in c]); L.append(q if q.is_valid else q.buffer(0))
                except Exception: pass
    if not L: L = [box(-1005, -262, -895, -140), box(-992, -122, -930, -46)]
    return shapely.union_all(L)
