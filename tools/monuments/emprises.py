"""Écrit tools/monuments/emprises_tout.json : contours au sol, bâtiments ordinaires remplacés, hauteurs, pour tous les monuments prévus.
rangement.py n'en publie (public/ville/monuments/emprises.json) que les monuments déjà fabriqués : d'autres équipes cessent de fabriquer les immeubles qui y figurent."""
import os, sys, json, pickle
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from liste import *
Y0 = 168


def neufs(N, noms):
    """tours plus récentes que la maquette"""
    from shapely.geometry import Polygon
    return [dict(cle=k, nom=noms[k], genre='batiment', ids_batiments=v['ids'], y0=v['y0'], hauteur=v['h'], centre=[round(Polygon(v['poly']).centroid.x, 1), round(Polygon(v['poly']).centroid.y, 1)], collision=True, polygone=[list(p) for p in v['poly']], trous=[], autres=[]) for k, v in N.items()]


def emprise(surfs, types=None):
    ps = []
    for s in surfs:
        if types and s['t'] not in types:
            continue
        p = Polygon(s['rings'][0][:, [0, 2]])
        if p.area > 0.02:
            ps.append(p.buffer(0) if not p.is_valid else p)
    from shapely import set_precision
    for pas in (0, .001, .01):                                                      # contours presque confondus : calcul refait sur une grille fine
        try: return unary_union([set_precision(p.buffer(0.08, join_style=2), pas) if pas else p.buffer(0.08, join_style=2) for p in ps], **(dict(grid_size=pas) if pas else {})).buffer(-0.08, join_style=2)
        except Exception as e: x = e
    raise x


def polys(g):
    L = list(g.geoms) if hasattr(g, 'geoms') else [g]
    L = [Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 6]).simplify(0.12) for p in L if p.area > 3]
    return sorted(L, key=lambda p: -p.area)


def anneau(r):
    return [[round(x, 2), round(z, 2)] for x, z in list(r.coords)[:-1]]


def main():
    from maquette import ordinaire                                                 # petits fichiers sortis par extrait_ordinaires.py
    out = []
    for genre, D in (('batiment', BATIMENTS), ('objet', OBJETS), ('pont', PONTS)):
        for cle, v in D.items():
            if not os.path.exists(REM + v[1] + '.pkl'): print(cle, 'maquette absente'); continue
            o = pickle.load(open(REM + v[1] + '.pkl', 'rb'))
            surfs = [s for b in o for s in b['surfs']]
            ids = [i for _, i in v[2]] if genre == 'batiment' else []; bati = {i: dict(surfs=ordinaire(a, i)) for a, i in v[2]} if genre == 'batiment' else {}
            y = np.concatenate([s['rings'][0][:, 1] for s in surfs]) - Y0
            g = emprise(surfs)
            for i in ids:
                e = emprise(bati[i]['surfs'], ('R', 'G'))
                try: g = g.union(e)
                except Exception: from shapely import make_valid, set_precision; g = set_precision(make_valid(g), .01).buffer(0).union(set_precision(make_valid(e), .01).buffer(0), grid_size=.01)
                y = np.concatenate([y] + [s['rings'][0][:, 1] - Y0 for s in bati[i]['surfs']])
            L = polys(g.buffer(0.05).buffer(-0.05))
            c = L[0].centroid
            out.append(dict(cle=cle, nom=v[0], genre=genre, ids_batiments=ids, y0=round(float(y.min()), 2), hauteur=round(float(y.max() - y.min()), 2),
                            centre=[round(c.x, 1), round(c.y, 1)], collision=genre != 'pont',
                            polygone=anneau(L[0].exterior), trous=[anneau(h) for h in L[0].interiors],
                            autres=[dict(polygone=anneau(p.exterior), trous=[anneau(h) for h in p.interiors]) for p in L[1:]]))
            print(cle, genre, len(L), round(sum(p.area for p in L)), out[-1]['y0'], out[-1]['hauteur'], len(out[-1]['polygone']), len(out[-1]['trous']))
    from sites import SITES, LIEUX; from liste import SITES_NOMS
    for cle, S in {**SITES, **LIEUX}.items(): P = Polygon(S['poly']); out.append(dict(cle=cle, nom=SITES_NOMS[cle], genre='site', ids_batiments=[], y0=88.0 if cle in SITES else 25.0, hauteur=22.0, centre=[round(P.centroid.x, 1), round(P.centroid.y, 1)], collision=False, polygone=[list(p) for p in S['poly']], trous=[], autres=[]))
    from liste import NEUFS
    out += neufs(NEUFS, SITES_NOMS)
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'emprises_tout.json')
    json.dump(out, open(d + '.part', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(d + '.part', d)
    print(os.path.getsize(d))


main()
