"""Perrons et degrés dessinés par les monuments, hors du bâti -> public/ville/monuments/perrons.json : [{ cle, bas (sol au pied), haut, polys: [[[x, z]…]…] }]
L'équipe RUES n'y pose ni marche, ni bordure, ni sol en pente : le sol de la place continue à plat dessous. python3 perrons.py [cle…] (affiche)"""
import sys, os, json, numpy as np
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
from fabrique import ETAPES, DEST, TOUT
from monument import relief
def polys_(g): return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon']
def perrons(cle, h):
    z = np.load(ETAPES + cle + '.npz'); V, I = z['c_V'], z['c_I'].reshape(-1, 3); P = V[I]; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); a = np.linalg.norm(n, axis=1); ny = n[:, 1] / np.maximum(a, 1e-9); c = P.mean(1); s = h(c[:, 0], c[:, 2]); plan = lambda T, e: unary_union([Polygon(t[:, [0, 2]]).buffer(e) for t in T])
    k = (a > .06) & (np.abs(ny) > .9) & (c[:, 1] > s - .5) & (c[:, 1] < s + 6); toit = (np.abs(ny) > .15) & (P[..., 1].min(1) > s + 4.) & (a > .4)      # à découvert seulement : rien au-dessus
    if not k.any(): return None
    couvert = plan(P[toit], .02).buffer(.25).buffer(-.25); u = plan(P[k], .03).difference(couvert).buffer(-.3).buffer(.35).simplify(.08); L = [p for p in polys_(u) if p.area > 2.5]
    if not L: return None
    r = np.concatenate([np.array(p.exterior.coords) for p in polys_(unary_union(L).buffer(.8))]); return dict(cle=cle, bas=round(float(np.percentile(h(r[:, 0], r[:, 1]), 20)), 2), polys=[[[round(x, 2), round(y, 2)] for x, y in p.exterior.coords[:-1]] for p in L])
if __name__ == '__main__':
    E = {e['cle']: e for e in json.load(open(DEST + 'emprises.json'))}; R = relief(); h = lambda x, z: R(np.asarray(x, float), np.asarray(z, float)); O = []
    for cle, genre, *_ in TOUT:
        if genre != 'batiment' or cle not in E or not os.path.exists(ETAPES + cle + '.npz') or (sys.argv[1:] and cle not in sys.argv[1:]): continue
        try: p = perrons(cle, h)
        except Exception as x: print(cle, 'écarté :', str(x)[:80]); continue
        if p: O.append(p); print(cle, 'bas', p['bas'], 'aires', [round(Polygon(q).area, 1) for q in p['polys']][:8])
    if not sys.argv[1:]: json.dump(O, open(DEST + 'perrons.json.part', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(DEST + 'perrons.json.part', DEST + 'perrons.json'); print(len(O), 'perrons')
