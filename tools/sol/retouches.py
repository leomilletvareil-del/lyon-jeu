"""Lieux repris à la main d'après la photo aérienne de 2018 : place Bellecour."""
from commun import *
_B = lambda L: [(-150 + a / 4, -150 + b / 4) for a, b in L]                 # pixels de la vue (x -150, z -150, 0,25 m)
ALLEE = [(105, 705), (1005, 1005)]
HAIES = [[(92, 716), (158, 742)], [(166, 748), (292, 792)], [(318, 800), (470, 858)], [(560, 886), (612, 908)], [(626, 914), (792, 966)], [(822, 986), (944, 1086)], [(70, 770), (52, 830)], [(178, 772), (165, 830)], [(245, 812), (222, 872)]]
def bande(L, l): return LineString(_B(L)).buffer(l / 2, cap_style='flat')
def bassins_():
    import shapely.affinity as af
    return [af.rotate(af.scale(Point(*_B([c])[0]).buffer(1, 24), a, b), 18) for c, a, b in (((350, 880), 18.5, 5.2), ((675, 978), 18.5, 5.0))]
def bassins(): return [dict(contour=[[round(x, 2), round(z, 2)] for x, z in b.exterior.coords[:-1]], trous=[], y='sol', type='bassin') for b in bassins_()]
def speciales():
    sable = Polygon(_B([(740, 425), (1095, 515), (1090, 640), (1165, 650), (985, 905), (640, 790)]))
    diag = LineString(_B([(610, 790), (1060, 636), (1180, 596)])).buffer(2.2)
    statue = Polygon(_B([(622, 520), (700, 545), (665, 640), (585, 612)]))
    travers = Polygon(_B([(520, 800), (590, 820), (505, 1010), (435, 990)]))
    bs = shapely.union_all(bassins_())
    return [('place', 'marbre', bs.buffer(.45).difference(bs)), ('bassin', 'beton', bs), ('place', 'dalle_granit', statue), ('allee', 'trottoir', diag), ('place', 'trottoir', travers), ('place', 'dalle_granit', bande(ALLEE, 13)), ('place', 'sable', sable)]
