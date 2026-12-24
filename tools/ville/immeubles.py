"""Assemble les immeubles : maquettes photographiées + fiches BDNB + OpenStreetMap + plan à 10 cm (seuils) + numéros de rue,
par blocs de 4 x 4 secteurs (2 km de côté, 150 m de recouvrement) : la ville entière au demi-mètre ne tient pas en mémoire.
  tools/verrou.sh python3 tools/ville/immeubles.py A,B [A,B …]      bloc A = I // 4, B = J // 4 (30 à 60 s, 1,5 Go au plus)
  -> /home/claude/raw/ville/s_I_J.pkl   {(i, j) tuile de 128 m: [immeubles]} (voir docs/IMMEUBLES.md)
     /home/claude/raw/ville/blocs/H_A_B.npy + .json   hauteur des toits au pas de 0,5 m (pour les ombres et ce que cachent les voisins)
Sources préparées par tools/ville/sources.py."""
import os, sys, json, pickle, glob, math, collections, time, re, unicodedata, warnings
import numpy as np, numba as nb, shapely, cv2
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facade import plan
RAW = '/home/claude/raw/'; VILLE = RAW + 'ville/'; SRC = VILLE + 'src/'; Y0 = 168.; TX0, TZ0, TUILE, COTE = -1280, -2176, 128, 512
PAS, MARGE, RIVE = .5, 150, 40; NEUFS = RAW + 'laser/neufs/'
warnings.filterwarnings('ignore', category=RuntimeWarning); T0 = time.time()
def dit(*a): print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)
def secteur_de(x, z): return int((x - TX0) // COTE), int((z - TZ0) // COTE)

# ---------- hauteur des toits en plan
@nb.njit(cache=True)
def peint(H, tri, x0, z0, pas):
    nz, nx = H.shape
    for k in range(len(tri)):
        ax, ay, az, bx, by, bz, cx, cy, cz = tri[k]
        d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if abs(d) < 1e-9: continue
        i0 = max(0, int((min(ax, bx, cx) - x0) / pas)); i1 = min(nx - 1, int((max(ax, bx, cx) - x0) / pas) + 1)
        j0 = max(0, int((min(az, bz, cz) - z0) / pas)); j1 = min(nz - 1, int((max(az, bz, cz) - z0) / pas) + 1)
        for j in range(j0, j1 + 1):
            z = z0 + (j + .5) * pas
            for i in range(i0, i1 + 1):
                x = x0 + (i + .5) * pas
                u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d
                v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d
                if u >= -1e-6 and v >= -1e-6 and u + v <= 1 + 1e-6:
                    y = u * ay + v * by + (1 - u - v) * cy
                    if y > H[j, i]: H[j, i] = y
def plan3(r): return np.linalg.lstsq(np.c_[r[:, 0], r[:, 2], np.ones(len(r))], r[:, 1], rcond=None)[0]
def oriente(b):
    """murs d'un volume du laser tournés vers l'extérieur : le côté qui porte le toit est le dedans (livrés dans un sens variable ; à l'envers, facades() les prend pour des doublons et l'immeuble n'a plus que son toit)"""
    R_ = [(Polygon(q['rings'][0][:, [0, 2]]).buffer(0), float(q['rings'][0][:, 1].mean())) for q in b['surfs'] if q['t'] == 'R' and len(q['rings'][0]) > 3]
    for q in b['surfs']:
        if q['t'] != 'W': continue
        r = q['rings'][0]; p = plan(r)
        if p is None: continue
        m, h = r.mean(0), float(r[:, 1].max()) - .5; dedans = [any(y > h and g.contains(Point(m[0] + s * .3 * p['n'][0], m[2] + s * .3 * p['n'][2])) for g, y in R_) for s in (1, -1)]
        if dedans[0] and not dedans[1]: q['rings'] = [k[::-1].copy() for k in q['rings']]
def triangule(r):
    """triangles d'un pan de toit vu de dessus"""
    q = r[:-1] if len(r) > 3 and np.allclose(r[0], r[-1]) else r
    if len(q) == 3: return [q.ravel()]
    p = Polygon(r[:, [0, 2]])
    if not p.is_valid or p.area < .05: return []
    n = plan3(r); return [np.stack([(t := np.array(g.exterior.coords)[:3])[:, 0], n[0] * t[:, 0] + n[1] * t[:, 1] + n[2], t[:, 1]], 1).ravel() for g in shapely.constrained_delaunay_triangles(p).geoms]

# ---------- style architectural
def style(an, x, z, y0, niv):
    rd = -700 < x < -230 and -1050 < z < 700                       # Vieux Lyon, bas de Fourvière
    cr = -900 < x < 700 and -3300 < z < -1180                      # pentes et plateau de la Croix-Rousse
    if an is None: an = (1830 if niv and niv >= 3 else 1950) if -900 < x < 1600 and -3300 < z < 1500 else (1935 if niv and niv <= 2 else 1968)
    if an < 1690 or (rd and an < 1760 and x > -520): return 'renaissance'
    if an < 1845: return 'canut' if cr else 'classique'
    if an < 1915: return 'canut' if cr and an < 1880 and y0 > 12 else 'haussmann'
    return 'art_deco' if an < 1946 else 'moderne' if an < 1981 else 'contemporain'

# ---------- façades d'un immeuble
def affine(s, a, u0):
    """matrice 2x3 : (u, v, 1) -> coordonnées 0..1 de la photo"""
    p = s['rings'][0]; A = np.c_[p @ a - u0, p[:, 1], np.ones(len(p))]; M, *_ = np.linalg.lstsq(A, s['uv'][0].astype(float), rcond=None); return M.T, float(np.abs(A @ M - s['uv'][0]).max())
class Bloc:
    def __init__(s, A, B):
        s.A, s.B = A, B; s.bx0, s.bz0 = TX0 + A * 4 * COTE, TZ0 + B * 4 * COTE; s.x0, s.z0, s.x1, s.z1 = s.bx0 - MARGE, s.bz0 - MARGE, s.bx0 + 4 * COTE + MARGE, s.bz0 + 4 * COTE + MARGE; s.nx, s.nz = int((s.x1 - s.x0) / PAS), int((s.z1 - s.z0) / PAS)
    def au(s, T, x, z): return T[np.clip(((np.asarray(z) - s.z0) / PAS).astype(int), 0, s.nz - 1), np.clip(((np.asarray(x) - s.x0) / PAS).astype(int), 0, s.nx - 1)]
    def dans(s, x, z, m=0): return s.bx0 - m <= x < s.bx0 + 4 * COTE + m and s.bz0 - m <= z < s.bz0 + 4 * COTE + m
    def charge(s):
        s.bats = []
        for I in range(s.A * 4 - 1, s.A * 4 + 5):
            for J in range(s.B * 4 - 1, s.B * 4 + 5):
                for f in sorted(glob.glob(f'{SRC}bati/b_{I}_{J}_*.pkl')): s.bats += [b for b in pickle.load(open(f, 'rb')) if s.dans(b['c'][0], b['c'][2], MARGE + 60)]
        s.H = s.hauteurs(s.bats); neufs, partis = s.depuis_2018(); s.P = s.H               # H : toits de 2018, ceux que voyaient les photos ; P : toits d'aujourd'hui
        C = np.array([(b['c'][0], b['c'][2]) for b in s.bats]).reshape(-1, 2)
        for b in neufs: b['autour'] = int((np.hypot(C[:, 0] - b['c'][0], C[:, 1] - b['c'][2]) < 75).sum()) if len(C) else 0      # maquettes de Lyon autour : aucune = commune voisine, l'immeuble n'est pas neuf, il était seulement hors des maquettes
        if neufs or partis: s.bats = [b for b in s.bats if b['id'] not in partis] + neufs; s.P = s.hauteurs(s.bats)
        dit('bloc', (s.A, s.B), len(s.bats), 'immeubles dont', len(neufs), 'neufs,', len(partis), 'disparus')
    def hauteurs(s, B):
        H = np.full((s.nz, s.nx), -1e3, np.float32); tri = [t for b in B for q in b['surfs'] if q['t'] == 'R' for t in triangule(q['rings'][0])]
        if tri: peint(H, np.array(tri, np.float64), float(s.x0), float(s.z0), PAS)
        return H
    def depuis_2018(s):
        """immeubles construits et démolis depuis les photos (laser 2023, équipe LASER : raw/laser/neufs/)"""
        neufs, partis, refaits = [], set(), set()
        for I in range(s.A * 4 - 1, s.A * 4 + 5):
            for J in range(s.B * 4 - 1, s.B * 4 + 5):
                p = f'{NEUFS}{I}_{J}'
                if not (os.path.exists(p + '.json') and os.path.exists(p + '.pkl')): continue
                N_ = json.load(open(p + '.json')); hors = {q['id'] for q in N_['neufs'] if q.get('hors')}; mo = {q['id'] for q in N_['neufs'] if q.get('mo')}; partis |= set(N_.get('demolis', [])); q = f'{RAW}laser/toits/{I}_{J}.json'
                if os.path.exists(q): refaits |= {(i, abs(v.get('dy', 0))) for i, v in json.load(open(q)).items() if 'refait' in v and 'demoli' not in v}
                for b in pickle.load(open(p + '.pkl', 'rb')):
                    g = [q['rings'][0] for q in b['surfs'] if q['t'] == 'R']
                    if not g or b['id'] in mo: continue      # un monument a déjà son modèle
                    b['hors'] = b['id'] in hors
                    for q in b['surfs']:
                        for k in q['rings']: k[:, 1] -= Y0
                    oriente(b)
                    b['c'] = np.concatenate(g).mean(0)
                    if s.dans(b['c'][0], b['c'][2], MARGE + 60): neufs.append(b)
        # un immeuble « refait » ne part que si un volume neuf couvre vraiment sa place ; sinon l'ancien reste, avec sa photo
        sol = lambda b: unary_union([Polygon(q['rings'][0][:, [0, 2]]).buffer(0) for q in b['surfs'] if q['t'] == 'R' and len(q['rings'][0]) > 3]); N = [sol(b) for b in neufs]; T = STRtree(N) if N else None; gardes = set()
        refaits = dict(refaits); bd = sources()['bdnb']
        def annee(g):
            q = max(bd['arbre'].query(g), key=lambda i: bd['geo'][i].intersection(g).area, default=None); return None if q is None else ent((bd['ffo'].get(bd['fid'][q]) or {}).get('annee_construction'))
        for b in s.bats:
            if b['id'] in partis and b['id'] in refaits:
                g = sol(b); a = annee(g)
                if a and a < 2016 and refaits[b['id']] < 8: gardes.add(b['id']); continue      # hauteur mal connue en 2018, pas une reconstruction (21 rue Juiverie, 1750) : sa vraie photo vaut mieux qu'un volume nu
                if T is None or sum(N[k].intersection(g).area for k in T.query(g)) < .35 * g.area: gardes.add(b['id'])
        vieux = [sol(b) for b in s.bats if b['id'] in gardes]      # et un volume neuf posé sur un immeuble gardé ne le double pas
        if vieux: V = unary_union(vieux); neufs = [b for b, g in zip(neufs, N) if g.is_empty or g.intersection(V).area < .5 * g.area]
        return neufs, partis - gardes
    def rues(s, osm):
        """espace de la rue : 18 m autour des voies et des places, sans traverser un bâtiment"""
        z = box(s.x0 - 30, s.z0 - 30, s.x1 + 30, s.z1 + 30); S = np.zeros((s.nz, s.nx), np.uint8); px = lambda c: np.round((np.asarray(c)[:, :2] - [s.x0, s.z0]) / PAS * 16).astype(np.int32)
        for i in osm['arbre'].query(z):
            g = osm['voies'][i]
            for h in getattr(g, 'geoms', [g]):
                if h.geom_type == 'LineString': cv2.polylines(S, [px(h.coords)], False, 1, 2, cv2.LINE_8, 4)
                elif h.geom_type == 'Polygon': cv2.fillPoly(S, [px(h.exterior.coords)], 1, cv2.LINE_8, 4)
        libre = (s.P < -900).astype(np.uint8); S &= libre; k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        for _ in range(36): S = cv2.dilate(S, k3) & libre
        s.S = S
    def facades(s, b, sol):
        """murs coplanaires réunis, partie cachée par le voisin retirée, classe rue / cour / pignon"""
        murs = [(pl, q) for q in b['surfs'] if q['t'] == 'W' for pl in [plan(q['rings'][0])] if pl is not None and pl['aire'] >= .3]; murs.sort(key=lambda t: -t[0]['aire']); groupes = []; fac = []; au = s.au
        for pl, q in murs:
            for G in groupes:
                if G['n'] @ pl['n'] > .9994 and np.abs((q['rings'][0] - G['o']) @ G['n']).max() < .18: G['m'].append(q); break
            else: groupes.append(dict(n=pl['n'], a=pl['a'], o=pl['o'], m=[q]))
        for G in groupes:
            a, n = G['a'], G['n']; pg = []
            for q in G['m']: r = q['rings'][0]; p = Polygon(np.c_[r @ a, r[:, 1]]).buffer(0); pg.append(p); q['_p'] = p
            U = unary_union([p.buffer(.03, join_style=2) for p in pg]).buffer(-.03, join_style=2)
            for q in getattr(U, 'geoms', [U]):
                if q.is_empty or q.area < .4: continue
                u0, v0, u1, v1 = q.bounds
                if u1 - u0 < .25: continue
                base = G['o'] + (u0 - G['o'] @ a) * a; us = np.arange(u0 + min(.25, (u1 - u0) / 2), u1, .5); X = base[0] + (us - u0) * a[0]; Z = base[2] + (us - u0) * a[2]
                de = lambda d: au(s.P, X + n[0] * d, Z + n[2] * d)
                dehors = np.minimum(de(.75), de(1.25)); dedans = np.maximum(de(-.75), de(-1.25))
                if np.mean(dehors > v0 + .6 * (v1 - v0)) > .7 and np.mean(dedans < v0 + .3 * (v1 - v0)) > .7: continue      # mur retourné : doublon intérieur
                cache = dehors > v0 + .5; vis = q
                if cache.any(): vis = q.difference(unary_union([box(u - .26, v0 - 1, u + .26, h) for u, h in zip(us, dehors) if h > v0 + .5])).buffer(-.12, join_style=2).buffer(.12, join_style=2)
                for w in getattr(vis, 'geoms', [vis]):
                    if w.is_empty or w.area < 1.0: continue
                    w = w.simplify(.06); a0, b0, a1, b1 = w.bounds
                    if a1 - a0 < .4 or b1 - b0 < .4: continue
                    m = (us >= a0) & (us <= a1); lib = np.mean(~cache[m]) if m.any() else 1; Sx = au(s.S, X[m] + n[0] * 1.6, Z[m] + n[2] * 1.6) if m.any() else np.zeros(1)
                    cl = 'rue' if Sx.mean() > .4 and lib > .5 else 'pignon' if lib < .5 else 'cour'; src = []
                    for t in G['m']:
                        if t['tex'] and t['_p'].intersects(w): M, e = affine(t, a, a0); c = np.array((t['_p'] if t['_p'].geom_type == 'Polygon' else t['_p'].convex_hull).exterior.coords); src.append(dict(tex=t['tex'], M=M, err=e, poly=(c - [a0, 0]).astype(np.float32)))
                    o = base + (a0 - u0) * a; L = a1 - a0
                    fac.append(dict(cl=cl, o=(float(o[0]), float(o[2])), d=(float(a[0]), float(a[2])), n=(float(n[0]), float(n[2])), L=float(L), v0=float(b0), v1=float(b1), poly=np.round(np.array(w.exterior.coords)[:-1] - [a0, 0], 3),
                                    trous=[np.round(np.array(t.coords)[:-1] - [a0, 0], 3) for t in w.interiors if Polygon(t).area > .5], src=src, boutiques=[], portes=[], sol=None))
        for q in b['surfs']: q.pop('_p', None)
        if fac:                                                    # sol du jeu devant chaque bout de façade, à 1 m du mur
            P = np.array([[f['o'][0] + f['d'][0] * u + f['n'][0], f['o'][1] + f['d'][1] * u + f['n'][1]] for f in fac for u in (0, f['L'])]); h = sol.h(P[:, 0], P[:, 1])
            for k, f in enumerate(fac): p, q = h[2 * k], h[2 * k + 1]; f['sol'] = (float(p), float(q)) if p == p and q == q else (f['v0'] + .3, f['v0'] + .3)
        return fac
USAGES = dict(office='Tertiaire', commercial='Tertiaire', retail='Tertiaire', hotel='Tertiaire', school='Tertiaire', university='Tertiaire', hospital='Tertiaire', public='Tertiaire', train_station='Tertiaire', industrial='Secondaire', warehouse='Secondaire', apartments='Résidentiel collectif', residential='Résidentiel collectif', house='Résidentiel individuel')
def ent(v):
    try: v = int(float(v)); return v if v > 0 else None
    except (TypeError, ValueError): return None
def niveaux(at, F):
    """nombre d'étages, rez-de-chaussée compris (le cadastre compte à partir de 0 : NIVAPP = 5 pour un cinquième étage)"""
    n = ent(at.get('NIVAPP')); return n + 1 if n else ent(F.get('nb_niveau'))
def cle(s): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', (s or '').lower()).replace('œ', 'oe'))
def replace_commerces(b):
    """un commerce rattaché à un mur d'attique ou à un retour étroit revient à la façade de plain-pied la plus proche du même immeuble"""
    plain = [f for f in b['facades'] if f['cl'] == 'rue' and f['L'] > 2.6 and f['v1'] - f['v0'] > 3 and f['v0'] - max(f['sol'] or [f['v0']]) < 1.5]; tous = [q for f in b['facades'] for q in f['boutiques']]
    if not plain or not tous: return
    for f in b['facades']: f['boutiques'] = []
    for q in tous:
        best = None
        for f in plain:
            dx, dz = q['x'] - f['o'][0], q['z'] - f['o'][1]; u = min(max(dx * f['d'][0] + dz * f['d'][1], 0), f['L']); d = math.hypot(dx - u * f['d'][0], dz - u * f['d'][1])
            if q.get('rue') and cle(q['rue']) == cle(f.get('rue')): d *= .5
            if best is None or d < best[0]: best = (d, f, u)
        best[1]['boutiques'].append({**q, 'u': round(best[2], 2)})

_src = {}
def sources():
    if not _src:
        o = pickle.load(open(SRC + 'osm.pkl', 'rb')); o['arbre'] = STRtree(o['voies']); o['noms_arbre'] = STRtree([g for g, _, _ in o['noms']]); b = pickle.load(open(SRC + 'bdnb.pkl', 'rb')); b['arbre'] = STRtree(b['geo']); _src.update(osm=o, bdnb=b, numeros=pickle.load(open(SRC + 'numeros.pkl', 'rb')))
        S = []
        for f in sorted(glob.glob(RAW + 'eq_rues/pcrs/a*.npz')):  # seuils des portes, plan à 10 cm lu par l'équipe RUES
            with np.load(f) as z: c, d = z['seuil_c'], z['seuil_o']; S += [c[d[i]:d[i + 1]] for i in range(len(d) - 1) if d[i + 1] - d[i] > 1]
        _src['seuils'] = S; dit('sources :', len(o['voies']), 'voies', len(o['lieux']), 'lieux', len(b['fid']), 'fiches', len(S), 'seuils', len(_src['numeros']), 'numéros')
    return _src
def assemble(A, B):
    Q = Bloc(A, B); Q.charge()
    if not Q.bats: dit('bloc vide'); return []
    s = sources(); osm, bd = s['osm'], s['bdnb']; Q.rues(osm); from relief import Sol; sol = Sol(); sortie = []; nf = collections.Counter()
    for b in Q.bats:
        if not Q.dans(b['c'][0], b['c'][2], RIVE): continue
        at = b['attrs']; fac = Q.facades(b, sol); nf.update(f['cl'] for f in fac)
        toits = [dict(r=np.round(q['rings'][0][:-1], 3), trous=[np.round(r[:-1], 3) for r in q['rings'][1:]], tex=q['tex'], uv=None if q['uv'] is None else [u[:-1] for u in q['uv']]) for q in b['surfs'] if q['t'] == 'R']
        if not toits and not fac: continue
        emp = unary_union([Polygon(t['r'][:, [0, 2]]).buffer(.02) for t in toits if len(t['r']) > 2]) if toits else Polygon(); best, ba = None, 0
        if not emp.is_empty:
            for i in bd['arbre'].query(emp):
                q = bd['geo'][i].intersection(emp).area
                if q > ba: ba, best = q, bd['fid'][i]
        F = bd['ffo'].get(best) or {}; D = bd['dpe'].get(best) or {}; an = ent(F.get('annee_construction')) or ent(at.get('APPDATMIN')) or ent(at.get('COMIDATMIN')); niv = niveaux(at, F); y0 = min([f['v0'] for f in fac] or [b['c'][1]]); tz = [t['r'][:, 1].max() for t in toits]; neuf = at.get('NEUF') == '1'
        voisin = neuf and (b.get('hors') or b.get('autour', 9) < 4)      # commune voisine : absent des maquettes de Lyon, pas forcément neuf
        if voisin: an = an or 1932 + int(47 * ((b['c'][0] * 7.3 + b['c'][2] * 3.1) % 1.)); niv = (ent(at.get('NIVEAUX')) or -1) + 1 or None      # Villeurbanne, Bron, Caluire… : date inconnue, bâti du XXe siècle
        elif neuf: an = an if an and an > 2015 else 2021; niv = (ent(at.get('NIVEAUX')) or -1) + 1 or None
        sortie.append(dict(id=b['id'], adr=at.get('ADRESSE') or ((bd['adr'].get(best) or {}).get('libelle_adr_principale_ban') or '').split(',')[0] or None, an=an, niv=niv, log=ent(F.get('nb_log')) or ent(at.get('NBAPP')), mur=F.get('mat_mur_txt'), toit=F.get('mat_toit_txt'), usage=F.get('usage_niveau_1_txt') if not neuf else USAGES.get(at.get('USAGE'), F.get('usage_niveau_1_txt') or 'Résidentiel'), volets=D.get('type_fermeture'),
                           balcon=D.get('presence_balcon'), menuiserie=D.get('type_materiaux_menuiserie'), nom=at.get('ADMINISTRA') or at.get('CULTE') or at.get('ENSEIGNEME') or at.get('NOMOFFICIE') or None, c=(float(b['c'][0]), float(b['c'][2])), y0=float(y0), h=float(max(tz) - y0) if tz else 0., emprise=emp, style=style(an, b['c'][0], b['c'][2], y0, niv), facades=fac, toits=toits, bdnb=best, **(dict(neuf=1) if neuf and not voisin else {})))
    dit('façades', dict(nf)); del Q.bats
    # ---------- commerces, entrées, numéros et seuils -> façade sur rue la plus proche
    rues = [(i, j) for i, b in enumerate(sortie) for j, f in enumerate(b['facades']) if f['cl'] == 'rue']; lig = [LineString([f['o'], (f['o'][0] + f['d'][0] * f['L'], f['o'][1] + f['d'][1] * f['L'])]) for f in (sortie[i]['facades'][j] for i, j in rues)]
    if rues:
        ar = STRtree(lig); emps = STRtree([b['emprise'] for b in sortie]); fa = lambda q: sortie[rues[q][0]]['facades'][rues[q][1]]; pied = lambda f: f['v0'] - max(f['sol'] or [f['v0']]) < 1.5
        for (i, j), l in zip(rues, lig):                           # nom de la rue devant chaque façade
            f = sortie[i]['facades'][j]; m = l.interpolate(.5, normalized=True); m = Point(m.x + f['n'][0] * 3, m.y + f['n'][1] * 3); c = [(osm['noms'][q][0].distance(m), osm['noms'][q][1]) for q in osm['noms_arbre'].query(m.buffer(40))]; f['rue'] = min(c)[1] if c else None
        def attache(x, z, dmax, rue=None, num=None, strict=False):
            p = Point(x, z); chez = {int(i) for i in emps.query(p, predicate='within')}; best, bd_ = None, 1e9
            for i in ar.query(p.buffer(dmax)):
                f = fa(i); d = lig[i].distance(p); bi = rues[i][0]
                if d > dmax or strict and not pied(f): continue
                if f['L'] < 1.5: d += 4
                if chez and bi in chez: d *= .45
                if rue and (cle(rue) in cle(sortie[bi]['adr']) or strict and cle(rue) == cle(f['rue'])): d *= .6
                if num and rue and re.search(rf'(^|[ ,;]){re.escape(num.lower())}([ ,])', (sortie[bi]['adr'] or '').lower()): d *= .6
                if d < bd_: bd_, best = d, i
            return best
        n1 = n2 = n3 = 0
        for l in osm['lieux']:
            if not Q.dans(l['x'], l['z'], 20): continue
            i = attache(l['x'], l['z'], 16, l['rue'], l['num'])
            if i is not None: fa(i)['boutiques'].append({**{k: v for k, v in l.items() if v}, 'u': round(float(lig[i].project(Point(l['x'], l['z']))), 2)}); n1 += 1
        for x, z, t in osm['entrees']:
            if Q.dans(x, z, 20) and (i := attache(x, z, 5)) is not None: fa(i)['portes'].append((round(float(lig[i].project(Point(x, z))), 2), t))
        for x, z, num, voie in s['numeros']:                       # le point est au droit de la porte d'allée
            if Q.dans(x, z, 20) and (i := attache(x, z, 7, voie, num, True)) is not None: fa(i).setdefault('nums', []).append((round(float(lig[i].project(Point(x, z))), 2), num)); n2 += 1
        for c in s['seuils']:                                      # marche de la porte : position, largeur et altitude vraies
            a, b = c[0], c[-1]; w = math.hypot(b[0] - a[0], b[1] - a[1])
            if not .55 < w < 7 or not Q.dans(a[0], a[1], 20): continue
            m = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); bon = None
            for i in ar.query(m.buffer(1.3)):
                f = fa(i); d = lig[i].distance(m)
                if d < 1.3 and pied(f) and abs((b[0] - a[0]) * f['d'][0] + (b[1] - a[1]) * f['d'][1]) > .92 * w and (bon is None or d < bon[0]): bon = (d, i)
            if bon: y = np.nanmean([a[2], b[2]]) if np.isfinite([a[2], b[2]]).any() else None; fa(bon[1]).setdefault('seuils', []).append((round(float(lig[bon[1]].project(m)), 2), round(w, 2), None if y is None else round(float(y), 2))); n3 += 1
        for x, z, nom in osm['murs']:                              # mur peint : la photo est gardée telle quelle
            i = min(ar.query(Point(x, z).buffer(14)), key=lambda i: lig[i].distance(Point(x, z)) - .02 * fa(i)['L'] * (fa(i)['v1'] - fa(i)['v0']) ** .5, default=None) if Q.dans(x, z, 20) else None
            if i is not None: fa(i)['peint'] = nom or 'mur peint'
        dit(n1, 'commerces', n2, 'numéros', n3, 'seuils placés')
    P = collections.defaultdict(lambda: collections.defaultdict(list))
    for b in sortie:
        if not Q.dans(*b['c']): continue
        replace_commerces(b); P[secteur_de(*b['c'])][int((b['c'][0] - TX0) // TUILE), int((b['c'][1] - TZ0) // TUILE)].append(b)
    os.makedirs(VILLE + 'blocs', exist_ok=True); h = f'{VILLE}blocs/H_{A}_{B}'; np.save(h + '.tmp.npy', Q.H); os.replace(h + '.tmp.npy', h + '.npy'); json.dump([Q.x0, Q.z0, PAS], open(h + '.json', 'w'))
    neuf_ = 0
    for (I, J), t in sorted(P.items()):                        # un secteur inchangé garde son fichier (et sa date) : rien à refaire derrière
        p = f'{VILLE}s_{I}_{J}.pkl'; o = pickle.dumps({k: v for k, v in sorted(t.items())}, protocol=4)
        if os.path.exists(p) and open(p, 'rb').read() == o: continue
        open(p + '.tmp', 'wb').write(o); os.replace(p + '.tmp', p); neuf_ += 1
    json.dump(sorted(P), open(f'{VILLE}blocs/fait_{A}_{B}.json', 'w')); dit('bloc', (A, B), sum(len(v) for t in P.values() for v in t.values()), 'immeubles', len(P), 'secteurs dont', neuf_, 'nouveaux ou changés'); return sorted(P)
if __name__ == '__main__':
    for q in sys.argv[1:]: assemble(*map(int, q.split(',')))
