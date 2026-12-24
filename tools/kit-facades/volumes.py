"""Volumes de toute la ville, sans photo : ce que le jeu dessine là où FAÇADES-PHOTO n'est pas encore passée, et l'horizon.

   tools/verrou.sh python3 tools/kit-facades/volumes.py lis          1. maquettes -> murs et toits par secteur (4 min, reprend où il s'est arrêté)
   tools/verrou.sh --fond python3 tools/kit-facades/volumes.py facades --duree 900     murs réunis, mitoyens retirés (15 min en tout ; relancer tant que le code de sortie est 3)
   tools/verrou.sh python3 tools/kit-facades/volumes.py secteurs     2. public/ville/facades/v_I_J.pk (7 min ; options : --neuf, ou des secteurs 6,3 6,4)
   tools/verrou.sh python3 tools/kit-facades/volumes.py horizon      3. public/ville/facades/horizon.pk (8 min ; --vite : ne refait que la couronne)
   Vraies couleurs : `/home/claude/raw/eq_photo/teintes_ville.pkl`, écrit par FAÇADES-PHOTO au fil de l'eau ; relancer 2 et 3 quand il a grandi. (`volumes.py teintes --duree 1200` : relevé de secours, 1 h de file de fond.)

Même format que s_I_J.pk (docs/IMMEUBLES.md), avec `gen: 1` sur chaque immeuble : ni images ni ouvertures, c'est src/facades/percements.js qui compose les façades.
Sources : maquettes 2018 de la Métropole (Licence Ouverte), BDNB et BD TOPO pour la couronne (Licence Ouverte), réseau des rues de la Métropole."""
import sys, os, json, glob, pickle, time, math, collections
import numpy as np, cv2, shapely
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, R + '/tools/ville')
from paquet import ecrit
RAW, EQ, SORTIE = '/home/claude/raw/', '/home/claude/raw/eq_facades3d/', R + '/public/ville/facades/'
Y0, TX0, TZ0, TUILE, SECT = 168., -1280, -2176, 128, 512
X0, Z0, X1, Z1 = -4900, -5850, 5400, 5800                          # tout Lyon
OX, OY = 1842511.1137, 5174721.0176
T0 = time.time(); os.makedirs(EQ, exist_ok=True)
def dit(*a): print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)
def pose(chemin, objet):
    t = chemin + '.tmp'; pickle.dump(objet, open(t, 'wb'), protocol=4); os.replace(t, chemin)
def entier(v):
    try: v = int(float(v)); return v if v > 0 else 0
    except (TypeError, ValueError): return 0

# ------------------------------------------------------------ 1. lecture des maquettes, rangée par secteur
def normale(p):
    q = np.roll(p, -1, 0); n = np.array([np.sum((p[:, 1] - q[:, 1]) * (p[:, 2] + q[:, 2])), np.sum((p[:, 2] - q[:, 2]) * (p[:, 0] + q[:, 0])), np.sum((p[:, 0] - q[:, 0]) * (p[:, 1] + q[:, 1]))])
    l = np.linalg.norm(n); return (n / l, l / 2) if l > 1e-6 else (None, 0)
def lis_un(b):
    murs, toits, tex = [], [], None
    for s in b['surfs']:
        p = np.asarray(s['rings'][0], np.float64)
        if len(p) > 3 and np.allclose(p[0], p[-1]): p = p[:-1]
        if len(p) < 3 or s['t'] not in 'RW': continue
        p = p.copy(); p[:, 1] -= Y0; tex = tex or s['tex']; uv = None if s.get('uv') is None else np.asarray(s['uv'][0], np.float32)[:len(p)]
        if s['t'] == 'R': toits.append((p, [np.asarray(r, np.float64)[:-1] - [0, Y0, 0] for r in s['rings'][1:]], uv))
        else: murs.append((p, uv))
    if not toits: return None
    a = b['attrs']; c = np.concatenate([t[0] for t in toits]); ap, ma, co = entier(a.get('NBAPP')), entier(a.get('NBMAIS')), entier(a.get('NBCOMIN'))
    an = next((entier(a.get(q)) for q in ('APPDATMIN', 'MAISDATMIN', 'COMIDATMIN', 'DEPDATMIN') if entier(a.get(q)) > 1000), None)
    niv = max(entier(a.get('NIVAPP')), entier(a.get('NIVMAIS')), entier(a.get('NIVCOMIN')))
    return dict(id=b['id'], adr=a.get('ADRESSE'), an=an, niv=niv + 1 if niv else 0, ap=ap, ma=ma, co=co, nom=a.get('CULTE') or a.get('ADMINISTRA') or a.get('SPORT') or None, culte=bool(a.get('CULTE')), tex=tex,
                c=(float((c[:, 0].min() + c[:, 0].max()) / 2), float((c[:, 2].min() + c[:, 2].max()) / 2)), murs=murs, toits=toits)
def lis():
    for f in sorted(glob.glob(RAW + 'pkl/bati_*.pkl')):
        k = f[-5]; but = f'{EQ}lu_{k}.pkl'
        if os.path.exists(but): continue
        out = [q for q in map(lis_un, pickle.load(open(f, 'rb'))) if q]; pose(but, out); dit(k, len(out), 'immeubles')
def tout():
    for f in sorted(glob.glob(EQ + 'lu_*.pkl')): yield f[-5], pickle.load(open(f, 'rb'))
def sect(c): return math.floor((c[0] - TX0) / SECT), math.floor((c[1] - TZ0) / SECT)

# ------------------------------------------------------------ hauteurs des toits et espace de la rue, au mètre
def cartes():
    but = EQ + 'cartes.npz'
    if os.path.exists(but): z = np.load(but); return z['H'], z['S']
    H = np.full((Z1 - Z0, X1 - X0), -32000, np.int16)                 # décimètres
    for k, B in tout():
        for b in B:
            for p, tr, _ in b['toits']:                                # hauteur moyenne du pan, puis pente par tranches : au mètre près, c'est assez
                q = np.round((p[:, [0, 2]] - [X0, Z0]) * 8).astype(np.int32); x0, y0 = np.maximum(q.min(0) // 8 - 1, 0); x1, y1 = q.max(0) // 8 + 2
                sub = H[y0:y1, x0:x1]
                if not sub.size: continue
                m = np.zeros(sub.shape, np.uint8); cv2.fillPoly(m, [q - np.array([x0 * 8, y0 * 8])], 1, cv2.LINE_8, 3)
                A = np.c_[p[:, 0], p[:, 2], np.ones(len(p))]; s = np.linalg.lstsq(A, p[:, 1], rcond=None)[0]; gy, gx = np.mgrid[y0:y0 + sub.shape[0], x0:x0 + sub.shape[1]]
                h = np.clip(s[0] * (gx + X0 + .5) + s[1] * (gy + Z0 + .5) + s[2], p[:, 1].min(), p[:, 1].max()) * 10
                np.maximum(sub, np.where(m > 0, h, -32000).astype(np.int16), out=sub)
        dit('hauteurs', k)
    S = np.zeros(H.shape, np.uint8); libre = (H < -30000).astype(np.uint8)
    for nom, larg in (('chaussees', None), ('chemins', 3.)):
        for f in json.load(open(f'{RAW}officiel/couches/{nom}.geojson'))['features']:
            g = f['geometry']; pr = f['properties'] or {}
            for l in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates'] if g['type'] == 'MultiLineString' else []):
                q = np.asarray(l, np.float64)[:, :2]; q = np.c_[q[:, 0] - OX - X0, -(q[:, 1] - OY) - Z0]
                e = larg or float(pr.get('largeurchaussee') or 6) + float(pr.get('largeurtrottoirdroit') or 1) + float(pr.get('largeurtrottoirgauche') or 1)
                cv2.polylines(S, [np.round(q * 8).astype(np.int32)], False, 1, max(1, int(round(min(e, 40)))), cv2.LINE_8, 3)
    S &= libre; k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    for _ in range(11): S = cv2.dilate(S, k3) & libre
    np.savez_compressed(but + '.tmp.npz', H=H, S=S); os.replace(but + '.tmp.npz', but); dit('cartes'); return H, S
def au(T, x, z): return T[np.clip((np.asarray(z) - Z0).astype(int), 0, T.shape[0] - 1), np.clip((np.asarray(x) - X0).astype(int), 0, T.shape[1] - 1)]

class Toits:
    """tous les pans de toit de la ville : hauteur exacte du voisin collé au mur (la carte au mètre bouche les courettes)"""
    def __init__(s, pres=None, plus=()):          # pres : centres des immeubles à traiter (sinon toute la ville) ; plus : immeubles en plus des maquettes
        P, Q = [], []; A = None if pres is None else np.array(pres)
        for _, B in [*(tout() if A is None or len(A) else ()), (0, plus)]:
            for b in B:
                if A is not None and np.abs(A - b['c']).max(1).min() > 130: continue
                for p, _t, _u in b['toits']:
                    g = Polygon(p[:, [0, 2]])
                    if not g.is_valid: g = g.buffer(0)
                    if g.area < .3 or g.geom_type != 'Polygon': continue
                    c = np.linalg.lstsq(np.c_[p[:, 0] - p[0, 0], p[:, 2] - p[0, 2], np.ones(len(p))], p[:, 1], rcond=None)[0]; P.append(g); Q.append((p[0, 0], p[0, 2], *c, p[:, 1].min(), p[:, 1].max()))
        s.arbre = shapely.STRtree(P); s.q = np.array(Q); dit(len(P), 'pans')
    def h(s, X, Z):
        o = np.full(len(X), -1e3); i, j = s.arbre.query(shapely.points(X, Z), predicate='intersects')
        if len(i): q = s.q[j]; np.maximum.at(o, i, np.clip(q[:, 2] * (X[i] - q[:, 0]) + q[:, 3] * (Z[i] - q[:, 1]) + q[:, 4], q[:, 5], q[:, 6]))
        return o

# ------------------------------------------------------------ façades d'un immeuble
def style(an, c, y0, niv):
    x, z = c; rd = x < -230 and -1050 < z < 700 and x > -700; cr = -3300 < z < -1180 and -900 < x < 700; centre = -900 < x < 1600 and -3300 < z < 1500
    if not an: an = 1850 if centre and niv >= 3 else 1935 if niv <= 2 else 1968
    s = 'renaissance' if an < 1690 or (rd and an < 1760) else ('canut' if cr else 'classique') if an < 1845 else ('canut' if cr and an < 1880 and y0 > 12 else 'haussmann') if an < 1915 else 'art_deco' if an < 1946 else 'moderne' if an < 1981 else 'contemporain'
    return s, an
def facades(b, H, S, V):
    G = []
    for p, uv in b['murs']:
        n, aire = normale(p)
        if n is None or abs(n[1]) > .12 or aire < .4: continue
        n = np.array([n[0], 0, n[2]]); n /= np.linalg.norm(n)
        for g in G:
            if g[0] @ n > .9990 and np.abs((p - g[1]) @ g[0]).max() < .20: g[2].append(p); break
        else: G.append((n, p[0], [p]))
    F = []
    for n, o, L in G:
        a = np.array([n[2], 0, -n[0]]); P = []
        for p in L:
            q = Polygon(np.c_[p @ a, p[:, 1]])
            if not q.is_valid: q = q.buffer(0)
            if q.area > .05: P.append(q.buffer(.04, join_style=2))
        if not P: continue
        U = unary_union(P).buffer(-.04, join_style=2)
        for q in getattr(U, 'geoms', [U]):
            if q.geom_type != 'Polygon' or q.area < 1.2: continue
            u0, v0, u1, v1 = q.bounds
            if u1 - u0 < .4 or v1 - v0 < .6: continue
            base = o + (u0 - o @ a) * a; us = np.arange(u0 + min(.5, (u1 - u0) / 2), u1, 1.); X, Z = base[0] + (us - u0) * a[0], base[2] + (us - u0) * a[2]
            dehors = np.minimum(au(H, X + n[0] * 1.3, Z + n[2] * 1.3), au(H, X + n[0] * 2.1, Z + n[2] * 2.1)) / 10; dedans = np.maximum(au(H, X - n[0] * 1.2, Z - n[2] * 1.2), au(H, X - n[0] * 2.2, Z - n[2] * 2.2)) / 10
            if np.mean(dehors > v0 + .6 * (v1 - v0)) > .7 and np.mean(dedans < v0 + .3 * (v1 - v0)) > .7: continue           # doublon retourné
            colle = V.h(X + n[0] * .3, Z + n[2] * .3); cache = colle > v0 + 1.; dehors = np.where(cache, colle, -1e3)
            if cache.any():                                            # on garde ce qui dépasse du voisin
                q = q.difference(unary_union([box(u - .51, v0 - 1, u + .51, h - .15) for u, h, c in zip(us, dehors, cache) if c])).buffer(-.25, join_style=2).buffer(.25, join_style=2)
            for w in getattr(q, 'geoms', [q]):
                if w.geom_type != 'Polygon' or w.area < 2.: continue
                w = w.simplify(.12); a0, b0, a1, b1 = w.bounds
                if a1 - a0 < .6 or b1 - b0 < .8: continue
                m = (us >= a0) & (us <= a1); lib = np.mean(~cache[m]) if m.any() else 1.; rue = m.any() and au(S, X[m] + n[0] * 1.8, Z[m] + n[2] * 1.8).mean() > .4
                o2 = base + (a0 - u0) * a
                F.append(dict(c=0 if rue and lib > .5 else 2 if lib < .5 else 1, o=o2, d=a, n=n, L=a1 - a0, p=np.array(w.exterior.coords)[:-1] - [a0, 0], tr=[np.array(t.coords)[:-1] - [a0, 0] for t in w.interiors if Polygon(t).area > 1.5]))
    return F
def bas(f):
    """sol à gauche et à droite : le bas du contour à chaque bout"""
    p = f['p']; L = f['L']; g = [q[1] for q in p if q[0] < L * .25 + .3]; d = [q[1] for q in p if q[0] > L * .75 - .3]; m = min(q[1] for q in p); return [min(g or [m]), min(d or [m])]
def matiere(b, st, an):
    """matière du toit d'après la pente et l'époque"""
    out = []
    for p, tr, _ in b['toits']:
        n, _a = normale(p); pente = math.degrees(math.acos(min(1, abs(n[1])))) if n is not None else 0
        out.append('toit_bitume' if pente < 5 and an > 1930 else 'zinc' if pente < 9 else 'ardoise' if pente > 48 else 'tuile_plate' if an > 1935 and (graine(b['id']) & 3) else 'tuile_canal')
    return out
PALETTE = dict(renaissance=[(207, 156, 134), (214, 164, 142), (215, 185, 152), (226, 208, 178), (196, 150, 128)], classique=[(226, 218, 206), (213, 192, 166), (224, 208, 182), (211, 172, 152), (198, 192, 184), (232, 222, 204)], haussmann=[(214, 208, 196), (222, 214, 198), (200, 194, 184), (216, 200, 178)],
               canut=[(224, 210, 186), (230, 222, 206), (212, 184, 156)], art_deco=[(222, 216, 204), (208, 200, 188)], moderne=[(214, 210, 202), (200, 194, 184), (222, 218, 208), (190, 184, 174), (216, 202, 184)], contemporain=[(224, 222, 216), (196, 192, 186), (232, 226, 214), (176, 170, 162), (150, 146, 142), (206, 178, 148)])
TOITS = dict(tuile_canal=[(168, 112, 88), (152, 104, 84), (176, 124, 98), (140, 100, 84), (160, 118, 96)], tuile_plate=[(150, 92, 74), (136, 86, 72), (124, 88, 78), (160, 104, 82)], ardoise=[(92, 98, 106), (84, 90, 98), (104, 108, 112)], zinc=[(150, 156, 160), (138, 144, 148)], toit_bitume=[(140, 138, 134), (120, 118, 116), (168, 164, 156), (104, 102, 102)])
def graine(s):
    h = 2166136261
    for c in s.encode(): h = ((h ^ c) * 16777619) & 0xffffffff
    return h
def r1(v): return round(float(v), 1)
def r2(v): return round(float(v), 2)
def monuments():
    m = R + '/public/ville/monuments/emprises.json'; return {i: x['cle'] for x in json.load(open(m)) for i in x.get('ids_batiments', [])} if os.path.exists(m) else {}
def teintes_lues():
    """vraies couleurs : d'abord celles de FAÇADES-PHOTO (débarrassées de la lumière du vol, avec matière du toit, style, niveaux), sinon les nôtres"""
    T = {}
    for f in (EQ + 'teintes.pkl', RAW + 'eq_photo/teintes_ville.pkl'):
        if os.path.exists(f): T.update(pickle.load(open(f, 'rb')))
    dit(len(T), 'teintes'); return T
def etalonnes():
    """immeubles dont la couleur est calée sur la rue : ceux des tuiles `co: 1` de FAÇADES-PHOTO"""
    import gzip, struct
    S = set(); n = 0
    for f in glob.glob(SORTIE + 's_*.pk'):
        b = open(f, 'rb').read(); q = struct.unpack('<I', b[4:8])[0]; base = (8 + q + 3) & ~3
        for k, e in json.loads(b[8:8 + q]).items():
            if k.startswith('t_'):
                t = json.loads(gzip.decompress(b[base + e[0]:base + e[0] + e[1]])); n += 1
                if t.get('co'): S.update(m['id'] for m in t['im'])
    dit(len(S), 'immeubles étalonnés dans', n, 'tuiles'); return S
def reserve(duree=1e9):
    """façades de chaque immeuble (partie longue), gardées par arrondissement ; reprend où elle s'est arrêtée, code 3 si le temps manque"""
    V = None
    for f in sorted(glob.glob(EQ + 'lu_*.pkl')):
        k = f[-5]; but, part = f'{EQ}fac_{k}.pkl', f'{EQ}fac_{k}_part.pkl'
        if os.path.exists(but): continue
        if V is None: H, S = cartes(); V = Toits()
        B = pickle.load(open(f, 'rb')); P = pickle.load(open(part, 'rb')) if os.path.exists(part) else []
        while len(P) < len(B):
            if time.time() - T0 > duree: pose(part, P); dit(k, len(P), '/', len(B), 'à suivre'); sys.exit(3)
            P.append(facades(B[len(P)], H, S, V))
        pose(but, P)
        if os.path.exists(part): os.remove(part)
        dit('façades', k, len(P))
LOGEMENT, MAISON = {'apartments', 'residential', 'dormitory', 'yes;residential'}, {'house', 'detached', 'semidetached_house', 'terrace', 'bungalow'}
def neuf(b):
    """immeuble construit depuis 2018 : usage d'après OpenStreetMap, sinon d'après le volume"""
    q = lis_un(b)
    if not q: return None
    a = b['attrs']; u, n = a.get('USAGE') or '', entier(a.get('NIVEAUX')); q['nom'] = a.get('NOMOFFICIE') or None; q['an'] = 2021; q['niv'] = n + 1 if n else 0
    c = np.concatenate([t[0] for t in q['toits']]); h = c[:, 1].max() - min([p[:, 1].min() for p, _ in q['murs']] or [c[:, 1].min()]); aire = sum(Polygon(p[:, [0, 2]]).buffer(0).area for p, _, _ in q['toits'])
    if u in LOGEMENT or (u in ('', 'yes', 'construction') and 8 < h < 45 and aire < 1100): q['ap'] = 9
    elif u in MAISON or (u in ('', 'yes') and h <= 8 and aire < 220): q['ma'] = 1
    else: q['co'] = 1
    return q
def laser():
    """ce que le laser de 2023 a mesuré (équipe LASER) : toits { id: { ch, lu, ed, dy, et, vu } }, immeubles disparus depuis 2018, immeubles neufs avec leurs façades"""
    Z, partis, N = {}, set(), []
    for f in glob.glob(RAW + 'laser/toits/*.json'): Z.update(json.load(open(f)))
    partis |= {i for i, v in Z.items() if v.get('demoli')}
    for f in glob.glob(RAW + 'laser/neufs/*.json'):
        d = json.load(open(f)); partis |= set(d.get('demolis', [])) if isinstance(d, dict) else set()          # liste.json est une liste de noms, pas un secteur
    for f in glob.glob(RAW + 'laser/neufs/*.pkl'): N += [q for q in map(neuf, pickle.load(open(f, 'rb'))) if q]
    if N:
        H, S = cartes(); V = Toits([b['c'] for b in N], N)
        for b in N: b['F'] = facades(b, H, S, V)
    dit('laser :', len(Z), 'toits mesurés,', len(partis), 'immeubles disparus,', len(N), 'neufs'); return Z, partis, N
def releve(b, z):
    """pose les mesures sur un immeuble de 2018 ; un toit nettement plus haut ou plus bas qu'en 2018 est décalé"""
    if z.get('vu', 0) <= .5: return b
    b['lz'] = {k: z[k] for k in ('ch', 'lu', 'ed') if z.get(k)}; dy = z.get('dy') or 0
    if .5 < abs(dy) < 6 and z.get('et', 9) < .8:
        bas = min([p[:, 1].min() for p, _ in b['murs']] or [min(p[:, 1].min() for p, _, _ in b['toits'])]); eg = min(p[:, 1].min() for p, _, _ in b['toits']); seuil = bas + .55 * (eg - bas)
        if eg + dy - bas > 2.4:
            for p, tr, _ in b['toits']: p[:, 1] += dy; [t.__setitem__((slice(None), 1), t[:, 1] + dy) for t in tr]
            for f in b['F']:
                if f['p'][:, 1].max() > seuil: f['p'] = np.where((f['p'][:, 1:2] > seuil) & [[False, True]], f['p'] + [0, dy], f['p'])
    return b
def tout_prepare():
    """(arrondissement, immeubles avec leurs façades), à jour de 2023"""
    Z, partis, N = laser()
    for k, B in tout():
        for b, F in zip(B, pickle.load(open(f'{EQ}fac_{k}.pkl', 'rb'))): b['F'] = F
        yield k, [releve(b, Z.get(b['id'], {})) for b in B if b['id'] not in partis]
    if N: yield 'neufs', N
def prepare(b, T):
    """un immeuble : façades, style, étages, teintes"""
    F = b['F']; ys = [f['p'][:, 1].min() for f in F] or [min(p[:, 1].min() for p, _, _ in b['toits']) - 3]; y0 = min(ys); haut = max(p[:, 1].max() for p, _, _ in b['toits']); eg = np.median([p[:, 1].min() for p, _, _ in b['toits']]); h = haut - y0
    t = T.get(b['id']) or {}; niv = b['niv'] or t.get('niv') or 0; a = sum(Polygon(p[:, [0, 2]]).buffer(0).area for p, _, _ in b['toits']); st, an = style(b['an'], b['c'], y0, niv or round(max(3, eg - y0) / 3.1)); st = t['st'] if t.get('st') in PALETTE else st; et = {'renaissance': 3.4, 'classique': 3.5, 'haussmann': 3.7, 'canut': 3.9, 'art_deco': 3.1, 'moderne': 2.85, 'contemporain': 2.9}[st]
    us = 'Résidentiel collectif' if b['ap'] > 1 else 'Résidentiel individuel' if b['ma'] or (b['ap'] == 1 and a < 260) else 'Tertiaire & Autres' if b['co'] or h > 7 else 'Dépendance'
    bur = us.startswith('Tertiaire') and an > 1955
    if bur: et = 3.5
    n2 = max(1, round((eg - y0) / et)); niv = niv if niv and abs(niv - n2) <= max(1, n2 * .3) else n2
    mt = matiere(b, st, an); g = graine(b['id'])
    if t.get('m') in TOITS: mt = [t['m'] if m not in ('zinc', 'toit_bitume') or t['m'] in ('zinc', 'toit_bitume') else m for m in mt]
    pm = collections.Counter(); [pm.update({m: Polygon(p[:, [0, 2]]).buffer(0).area}) for m, (p, _, _) in zip(mt, b['toits'])]; mm = pm.most_common(1)[0][0]
    te = t.get('te') or [int(v * (.94 + .10 * ((g >> 9) % 16) / 16)) for v in PALETTE[st][g % len(PALETTE[st])]]; tt = t.get('tt') or [int(v * (.88 + .22 * ((g >> 5) % 16) / 16)) for v in TOITS[mm][(g >> 13) % len(TOITS[mm])]]
    return dict(b, F=F, y0=y0, h=h, eg=eg, niv=niv, st=st, an=an, us=us, bur=bur, mt=mt, mm=mm, te=[int(v) for v in te], tt=[int(v) for v in tt], aire=a, g=g)
def fiche(b, mon):
    """au format de docs/IMMEUBLES.md"""
    o = dict(id=b['id'], adr=(b['adr'] or None), an=b['an'], niv=b['niv'], st=b['st'], us=b['us'], vo=None, y0=r2(b['y0']), h=r2(b['h']), te=b['te'], tt=b['tt'], gen=1, f=[], t=[])
    if b['culte']: o['cu'] = 1
    if 'lz' in b: o['lz'] = 1; o.update({k: [[r1(v) if i not in (2, 3) else r2(v) for i, v in enumerate(q)] for q in L] for k, L in b['lz'].items()})     # toit mesuré au laser : on n'y invente plus rien
    if b['id'] in mon: o['mo'] = mon[b['id']]
    for f in b['F']:
        s = bas(f); H = f['p'][:, 1].max() - min(s); e = dict(c=f['c'], o=[r2(f['o'][0]), r2(f['o'][2])], d=[round(float(f['d'][0]), 4), round(float(f['d'][2]), 4)], L=r2(f['L']), p=[[r2(u), r2(v)] for u, v in f['p']], s=[r1(v) for v in s])
        if len(f['tr']): e['tr'] = [[[r2(u), r2(v)] for u, v in t] for t in f['tr']]
        if f['c'] == 0 and min(s) < b['y0'] + 6 and f['L'] > 1.6 and H > 4.2 and b['us'] != 'Résidentiel individuel': e['rd'] = dict(y=r2(max(s) + min(4.4 if b['st'] == 'haussmann' or b['bur'] else 3.8, H * .6)))
        o['f'].append(e)
    for (p, tr, _), m in zip(b['toits'], b['mt']):
        e = dict(p=[[r2(v) for v in q] for q in p], m=m)
        if tr: e['tr'] = [[[r2(v) for v in q] for q in t] for t in tr]
        o['t'].append(e)
    return o
def secteurs(quels, neuf):
    T = teintes_lues(); mon = monuments(); P = collections.defaultdict(dict); n = tot = 0; os.makedirs(SORTIE, exist_ok=True)
    # un immeuble appartient à la tuile de son centre ; les secteurs à cheval sur deux arrondissements attendent d'être complets
    for k, B in tout_prepare():
        for b in B:
            s = sect(b['c'])
            if quels and s not in quels: continue
            c = f"t_{math.floor((b['c'][0] - TX0) / TUILE)}_{math.floor((b['c'][1] - TZ0) / TUILE)}"; P[s].setdefault(c, []).append(fiche(prepare(b, T), mon)); n += 1
        dit('façades', k, n, 'immeubles')
    for s, tu in sorted(P.items(), key=lambda q: math.hypot(q[0][0] - 2, q[0][1] - 4)):
        f = f'{SORTIE}v_{s[0]}_{s[1]}.pk'; ecrit(f + '.tmp', {c: (dict(v=1, im=v), 'json.gz') for c, v in sorted(tu.items())}); os.replace(f + '.tmp', f); tot += os.path.getsize(f)
    dit(len(P), 'secteurs', n, 'immeubles', round(tot / 1e6, 1), 'Mo')

# ------------------------------------------------------------ 3. horizon
STYLES = ['renaissance', 'classique', 'haussmann', 'canut', 'art_deco', 'moderne', 'contemporain']; MAT = ['tuile_canal', 'tuile_plate', 'ardoise', 'zinc', 'toit_bitume']
class Forme:
    """sommets regroupés (tout ce qui est à moins de `tol` m se confond), toits, murs d'un immeuble de l'horizon"""
    def __init__(s, tol): s.tol, s.v, s.g, s.t, s.m = tol, [], {}, [], []
    def p(s, x, y, z):
        c = s.tol; k = (math.floor(x / c), math.floor(y / c), math.floor(z / c)); best, d = None, c * c
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for l in (-1, 0, 1):
                    for q in s.g.get((k[0] + i, k[1] + j, k[2] + l), ()):
                        w = s.v[q]; e = (w[0] - x) ** 2 + (w[1] - y) ** 2 + (w[2] - z) ** 2
                        if e < d: best, d = q, e
        if best is None: best = len(s.v); s.v.append((x, y, z)); s.g.setdefault(k, []).append(best)
        return best
    def toit(s, r, simple):
        q = shapely.simplify(Polygon(r[:, [0, 2]]), simple, preserve_topology=True)
        if q.is_empty or not q.is_valid or q.area < 1.5: return
        A = np.c_[r[:, 0], r[:, 2], np.ones(len(r))]; c, *_ = np.linalg.lstsq(A, r[:, 1], rcond=None); lo, hi = r[:, 1].min(), r[:, 1].max()
        for g in shapely.constrained_delaunay_triangles(q).geoms:
            t = np.array(g.exterior.coords)[:3]; j = [s.p(x, min(hi, max(lo, c[0] * x + c[1] * z + c[2])), z) for x, z in t]
            if len(set(j)) < 3: continue
            a, b, d = (s.v[k] for k in j); k = (b[0] - a[0]) * (d[2] - a[2]) - (d[0] - a[0]) * (b[2] - a[2])
            if abs(k) < .4: continue
            s.t.append(j if k < 0 else [j[0], j[2], j[1]])                  # z vers le sud : sens direct vu du dessus
    def murs(s, H, mini=.9):
        """bords libres du toit, sauf là où ce qui est derrière monte aussi haut"""
        E = {(t[i], t[(i + 1) % 3]) for t in s.t for i in range(3)}
        for i, j in E:
            if (j, i) in E: continue
            a, b = s.v[i], s.v[j]; dx, dz = b[0] - a[0], b[2] - a[2]; l = math.hypot(dx, dz)
            if l < mini: continue
            nx, nz = -dz / l, dx / l; k = np.array([.2, .5, .8]); h = au(H, a[0] + dx * k + nx * 1.4, a[2] + dz * k + nz * 1.4) / 10; y = np.minimum(a[1], b[1]) + abs(b[1] - a[1]) * .5
            if (h > y - .9).all(): continue
            s.m.append((i, j))
    def mur(s, a, b):
        i, j = s.p(*a), s.p(*b)
        if i != j: s.m.append((i, j))
def horizon(vite=False):
    H, S = cartes(); T = teintes_lues(); CO = etalonnes(); mon = monuments(); L = []
    def ajoute(F, st, niv, te, tt, mat, y0, c, dr=0):
        if not F.t or len(F.v) > 255 or len(F.t) > 255 or len(F.m) > 255: return False
        L.append((sect(c), F, st, min(255, niv), te, tt, mat, y0, dr)); return True
    ville = EQ + 'horizon_ville.pkl'
    if vite and os.path.exists(ville): L += pickle.load(open(ville, 'rb')); dit(len(L), 'immeubles repris')
    for k, B in [] if L else tout_prepare():
        for b in B:
            b = prepare(b, T)
            if b['aire'] < 18 or b['h'] < 2.6: continue
            tour = b['h'] > 45; droit = (11 + b['aire'] / 34) * (3 if tour else 1.6 if b['h'] > 28 else 1)            # triangles permis
            for tol, mini in ((1.5, 8.), (2.2, 14.), (3., 22.), (4., 40.), (6., 70.)):
                F = Forme(tol)
                for p, _, _ in b['toits']:
                    n, a = normale(p)
                    if n is None or abs(n[1]) < .12 or (a < mini and not tour): continue
                    F.toit(p, tol * .5)
                F.murs(H)
                if tol < 6 and (len(F.t) + 2 * len(F.m) > droit or len(F.v) > 250): continue
                st = STYLES.index(b['st']) + (8 if b['culte'] or b['us'] == 'Dépendance' or (b['us'].startswith('Tert') and b['aire'] > 1500 and b['h'] < 9) else 0) + (16 if b['bur'] and b['h'] > 24 else 0)
                if ajoute(F, st, 0 if st & 8 else b['niv'], b['te'], b['tt'], MAT.index(b['mm']), b['y0'] - 1, b['c'], (1 if b['id'] in mon else 0) | (2 if b['id'] in CO else 0)): break
        dit('horizon', k, len(L), 'immeubles', sum(len(q[1].t) + 2 * len(q[1].m) for q in L), 'triangles')
    if not vite or not os.path.exists(ville): pose(ville, L)
    couronne(ajoute, H, T); dit('avec la couronne', len(L), sum(len(q[1].t) + 2 * len(q[1].m) for q in L), 'triangles')
    ordre = sorted({q[0] for q in L}, key=lambda s: math.hypot(s[0] - 2.2, s[1] - 4.2)); rg = {s: i for i, s in enumerate(ordre)}; L.sort(key=lambda q: rg[q[0]])
    im, so, tr, mu, ds, n0 = bytearray(), [], [], [], [], 0
    for s in ordre:
        n = 0; x0, z0 = TX0 + s[0] * SECT, TZ0 + s[1] * SECT
        for q in L[n0:]:
            if q[0] != s: break
            _, F, st, niv, te, tt, mat, y0, dr = q; n += 1
            im += bytes([len(F.v), len(F.t), len(F.m), st, *te, niv, *tt, mat]) + np.array([round(y0 * 10), dr], np.int16).tobytes(); so.append((np.array(F.v) - [x0, 0, z0]) * 10); tr += F.t; mu += F.m
        ds.append([s[0], s[1], n0, n]); n0 += n
    f = SORTIE + 'horizon.pk'; ecrit(f + '.tmp', dict(meta=(dict(v=1, n=len(L), provisoire=1, secteurs=ds), 'json'), im=(bytes(im), 'bin.gz'), so=(np.round(np.concatenate(so)).astype(np.int16), 'bin.gz'), tr=(np.array(tr, np.uint8), 'bin.gz'), mu=(np.array(mu, np.uint8), 'bin.gz'))); os.replace(f + '.tmp', f)
    dit(len(L), 'immeubles', len(tr) + 2 * len(mu), 'triangles', round(os.path.getsize(f) / 1e6, 2), 'Mo')
def couronne(ajoute, H, T):
    """Villeurbanne, Caluire et les autres : emprises BDNB, hauteurs BD TOPO"""
    import pyarrow.parquet as pq, pyarrow as pa, pyarrow.compute as pc
    from pyproj import Transformer
    codes = ['69266', '69034', '69029', '69259', '69256', '69202', '69149', '69244', '69081', '69142', '69199', '69089', '69286', '69040', '69072', '69194', '69191']
    g = pq.read_table(RAW + 'bdnb/batiment_groupe.parquet', columns=['geom_groupe', 'batiment_groupe_id', 'code_commune_insee', 's_geom_groupe']); g = g.filter(pc.is_in(g['code_commune_insee'], pa.array(codes))).to_pydict(); ids = set(g['batiment_groupe_id'])
    h = pq.read_table(RAW + 'bdnb/batiment_groupe_bdtopo_bat.parquet', columns=['batiment_groupe_id', 'hauteur_mean', 'max_hauteur', 'altitude_sol_mean', 'l_usage_1']); h = h.filter(pc.is_in(h['batiment_groupe_id'], pa.array(ids))).to_pydict()
    h = {i: (a, m, z, u) for i, a, m, z, u in zip(h['batiment_groupe_id'], h['hauteur_mean'], h['max_hauteur'], h['altitude_sol_mean'], h['l_usage_1'])}; tr = Transformer.from_crs(2154, 3946, always_xy=True); vus = 0
    for w, i, s in zip(g['geom_groupe'], g['batiment_groupe_id'], g['s_geom_groupe']):
        q = h.get(i); s = float(s or 0)
        if not q or q[0] is None or q[2] is None or s < 60: continue
        ht = float(q[0]); y = float(q[2]) - Y0
        if ht < 5 or (s * ht < 2300 and ht < 12): continue
        P = shapely.from_wkt(w); gr = graine(i)
        for p in getattr(P, 'geoms', [P]):
            if p.area < 50: continue
            c = np.array(p.exterior.coords); X, Y = tr.transform(c[:, 0], c[:, 1]); c = np.c_[X - OX, -(Y - OY)]; m = c.mean(0)
            if not (-6500 < m[0] < 9000 and -8000 < m[1] < 8000): continue
            pres = (m[0] < -300 and m[1] < 6500) or (m[1] < -1700 and m[0] < 1800) or (m[1] > 5000 and m[0] < 900)          # collines et confluent : vus de plus près
            if ht < (12 if pres else 17) and p.area * ht < (2300 if pres else 5200): continue
            if X0 < m[0] < X1 and Z0 < m[1] < Z1 and au(H, [m[0]], [m[1]])[0] > -30000: continue          # déjà dans les maquettes
            d = shapely.simplify(Polygon(c), 2.6, preserve_topology=True); F = Forme(1.2); rr = d.minimum_rotated_rectangle; tuile = ht < 13 and rr.geom_type == 'Polygon' and d.area > .8 * rr.area
            if tuile:                                                                         # maison ou petit immeuble : toit à deux pans
                k = np.array(rr.exterior.coords)[:4]
                if np.linalg.norm(k[1] - k[0]) < np.linalg.norm(k[2] - k[1]): k = np.roll(k, -1, 0)
                l = np.linalg.norm(k[2] - k[1]); f = min(3.5, l * .5 * .42); e = y + max(2.6, ht - f * .5); A, B = (k[0] + k[3]) / 2, (k[1] + k[2]) / 2
                for t in ((k[0], k[1], B, A), (k[2], k[3], A, B)): F.toit(np.array([[t[0][0], e, t[0][1]], [t[1][0], e, t[1][1]], [t[2][0], e + f, t[2][1]], [t[3][0], e + f, t[3][1]]]), .1)
                R_ = [(k[0], e), (k[1], e), (B, e + f), (k[2], e), (k[3], e), (A, e + f)]
            else:
                e = y + ht; z = np.array(d.exterior.coords)[:-1]; F.toit(np.c_[z[:, 0], np.full(len(z), e), z[:, 1]], .1); R_ = [(v, e) for v in z]
            pts = np.array([v for v, _ in R_]); sg = np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1])
            if sg > 0: R_ = R_[::-1]                                                             # de gauche à droite vu de dehors
            for (a, ya), (b, yb) in zip(R_, R_[1:] + R_[:1]): F.mur((a[0], ya, a[1]), (b[0], yb, b[1]))
            if len(F.t) + 2 * len(F.m) > 70: continue
            us = str(q[3]); an = 1965 if ht > 14 else 1950; st = 5 if ht > 11 else 4; hangar = ('Indus' in us or 'Commercial' in us) and ht < 11
            te = PALETTE['moderne' if ht > 11 else 'classique'][gr % 5]; mat = 'tuile_plate' if tuile else 'toit_bitume'; tt = TOITS[mat][(gr >> 7) % 4]
            vus += ajoute(F, st + (8 if hangar else 0), 0 if hangar else max(1, round(ht / 2.9)), te, tt, MAT.index(mat), y - 1.5, m)
    dit('couronne', vus)

# ------------------------------------------------------------ vraies teintes d'après les photos
def teintes(duree):
    T = teintes_lues(); rng = np.random.default_rng(3); n = 0; fin = True; W = np.array([.114, .587, .299])
    for k, B in tout():
        for b in B:
            if b['id'] in T or not b['tex']: continue
            if time.time() - T0 > duree: fin = False; break
            im = cv2.imread(b['tex'], cv2.IMREAD_REDUCED_COLOR_4)
            if im is None: T[b['id']] = {}; continue
            h, w = im.shape[:2]; o = {}
            for cle, L in (('te', [(p, uv) for p, uv in b['murs']]), ('tt', [(p, uv) for p, _, uv in b['toits']])):
                pix = []
                for p, uv in L:
                    if uv is None or len(uv) < 3: continue
                    a = normale(p)[1]; q = rng.dirichlet(np.full(len(uv), .7), int(min(60, 6 + a * .6))) @ uv
                    pix.append(im[np.clip(((1 - q[:, 1]) * h).astype(int), 0, h - 1), np.clip((q[:, 0] * w).astype(int), 0, w - 1)])
                if not pix: continue
                v = np.concatenate(pix).astype(np.float32); l = v @ W; ok = l > 20
                if ok.sum() < 8: continue
                v, l = v[ok], l[ok]; a, c = np.quantile(l, [.55, .92] if cle == 'te' else [.30, .80]); m = v[(l >= a) & (l <= c)]
                if len(m): o[cle] = [int(x) for x in m.mean(0)[::-1]]
            T[b['id']] = o; n += 1
        if not fin: break
    pose(EQ + 'teintes.pkl', T); dit(n, 'teintes,', len(T), 'en tout'); sys.exit(0 if fin else 3)

if __name__ == '__main__':
    a = sys.argv[1:]; q = a[0] if a else ''
    if q == 'lis': lis()
    elif q == 'facades': lis(); reserve(int(a[a.index('--duree') + 1]) if '--duree' in a else 1e9)
    elif q == 'secteurs': lis(); reserve(); secteurs({tuple(map(int, s.split(','))) for s in a[1:] if ',' in s}, '--neuf' in a)
    elif q == 'horizon': lis(); reserve(); horizon('--vite' in a)
    elif q == 'teintes': lis(); teintes(int(a[a.index('--duree') + 1]) if '--duree' in a else 1200)
    else: print(__doc__)
