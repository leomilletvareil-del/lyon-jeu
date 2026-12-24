"""Plans d'eau de la ville et leur niveau -> /home/claude/raw/laser/eaux.pkl et public/ville/relief/eaux.json
La Saône, le Rhône, la darse et le port Édouard-Herriot forment une seule retenue, celle du barrage de Pierre-Bénite : 162,00 m NGF, soit -6,00 dans le jeu
(mesuré en 2018 : -5,7 à -6,3 selon le jour du vol ; en 2023 : voir docs/equipes/laser.md). Les lacs et bassins ont leur propre niveau, mesuré."""
import pickle, shapely
from shapely.geometry import box
from commun import *
import osm
RETENUE = -6.0; FLEUVE = {'a23392017': ('Rhône', 'rhone'), 'a14634247': ('Saône', 'saone'), 'a8264138': ('Port Édouard-Herriot', 'port'), 'a31473014': ('Darse de la Confluence', 'port')}
F = LAS + 'eaux.pkl'
def lit(): return pickle.load(open(F, 'rb'))
def principal():
    M = np.load(LAS + 'tin/h_1m.npy', mmap_mode='r'); Z = box(GX0, GZ0, GX0 + NX - 1, GZ0 + NZ - 1); L = []
    A = arrondissements().buffer(700)
    for p, g in osm.lit('eau'):
        if 'Poly' not in g.geom_type or not g.intersects(Z): continue
        if p['_id'] in FLEUVE: n, t = FLEUVE[p['_id']]; L.append((n, t, RETENUE, shapely.intersection(g, Z).buffer(0))); continue
        if p.get('natural') != 'water' or p.get('water') in ('river', 'canal', 'wastewater', 'stream', 'lock') or p.get('tunnel') or p.get('covered') == 'yes' or g.area < 60 or not A.intersects(g): continue
        r = g.buffer(-1.5) if g.area > 200 else g; b = [int(v) for v in g.bounds]; w = M[max(b[1] - GZ0, 0):b[3] - GZ0 + 2, max(b[0] - GX0, 0):b[2] - GX0 + 2]
        if not w.size: continue
        m = masque(r, max(b[0], GX0), max(b[1], GZ0), w.shape[1], w.shape[0]) > 0; v = np.asarray(w)[m]; v = v[np.isfinite(v)]
        if len(v) < 20: continue
        a, c, d = np.percentile(v, [10, 40, 90])
        if d - a > 1.2 and g.area < 3000: print('pente, ignoré :', p.get('name'), p['_id'], round(g.area), round(d - a, 2)); continue
        L.append((p.get('name') or {'fountain': 'Bassin', 'pond': 'Étang', 'basin': 'Bassin', 'reservoir': 'Réservoir'}.get(p.get('water'), "Pièce d'eau"), 'lac' if g.area > 20000 else 'bassin', round(float(c), 2), g))
    pickle.dump(L, open(F + '.tmp', 'wb')); os.replace(F + '.tmp', F); J = []
    for n, t, y, g in L:
        for q in polys(g.simplify(.25)):
            f = lambda r: [[round(a, 1), round(b, 1)] for a, b in list(r.coords)[:-1]]
            J.append(dict(nom=n, genre=t, y=y, contour=f(q.exterior), trous=[f(i) for i in q.interiors if shapely.Polygon(i).area > 4]))
    ecrit_json(RAC + '/public/ville/relief/eaux.json', J); print(len(L), 'plans d\'eau,', len(J), 'contours,', os.path.getsize(RAC + '/public/ville/relief/eaux.json') // 1024, 'Ko')
    for n, t, y, g in sorted(L, key=lambda q: -q[3].area)[:14]: print(' ', n, t, y, round(g.area), 'm2', [round(v) for v in g.bounds])
if __name__ == '__main__': principal()
