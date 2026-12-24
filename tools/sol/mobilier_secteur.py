"""Mobilier urbain d'un secteur, aux vraies places : plan topographique (candélabres, poteaux de feu, potelets, coffrets, bouches d'incendie), couches de la Métropole (corbeilles, bancs, arceaux, abris, silos, Vélo'v…), OpenStreetMap.
usage : mobilier_secteur.py I_J …  -> public/ville/sol/m_I_J.pk
  meta json {types: [noms], n, feux: [[id, x, z, cap]], panneaux: [[code, x, z, cap, h, l]], plaques: [[nom, x, z, cap, dy]]} ; inst uint16 (n, 4) : x, z en cm depuis le coin nord-ouest, cap (65536 = un tour), type | variante << 8 | sur un pont << 15"""
import sys, os, pickle, math, json, time, zlib, collections
import lieux, ortho5
import numpy as np, cv2, shapely
from shapely.geometry import Polygon, Point, LineString, box
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
from plan import seg, EQ, SRC, X0, Z0, C, Source, polys, lignes, U, nombre, dehors, est_pont, rayons, Patrimoine
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); import paquet
H = lambda *a: zlib.crc32(repr(a).encode()) / 2**32
cap = lambda d: float(math.atan2(d[0], d[1]))
def reseau():
    """feux du réseau : celui de toute la ville (équipe JEU) s'il existe, sinon celui du centre ; mêmes identifiants"""
    f = RAC + '/public/assets/jeu/reseau.pk'
    if os.path.exists(f):
        d = paquet.lit(f).get('reseau')
        if d: return d if isinstance(d, dict) else json.loads(bytes(d))
    return json.load(open(RAC + '/public/ville/reseau.json'))
def rangees(P, d=7.4, n=5):
    """points d'une même rangée serrée : {(x, z): cap de la rangée}"""
    if len(P) < n: return {}
    T = cKDTree(P); par = list(range(len(P)))
    def rac(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i, j in T.query_pairs(d): par[rac(i)] = rac(j)
    G = collections.defaultdict(list); [G[rac(i)].append(i) for i in range(len(P))]; o = {}
    for g in G.values():
        if len(g) < n: continue
        for i in g: k = [j for j in T.query(P[i], k=3)[1] if j < len(P) and j != i]; v = P[k[-1]] - P[k[0]] if len(k) > 1 else P[k[0]] - P[i]; o[(round(P[i][0], 2), round(P[i][1], 2))] = float(math.atan2(v[0], v[1]) + math.pi / 2)
    return o
def ombre_haute(x, z):
    """un objet de plus de deux mètres porte-t-il une ombre fine ici, au soleil, sur la photo de 2023 ?"""
    im = ortho5.vue(x - 3, z - 3, x + 3, z + 3, .05, False).astype(np.float32); L = cv2.GaussianBlur(im.mean(2), (0, 0), 1.); Y, X = np.mgrid[:120, :120]; d = np.hypot(X - 59.5, Y - 59.5) * .05; f = float(np.percentile(L[(d > .8) & (d < 2.6)], 65))
    if f < 85: return False
    t = np.arange(36) * math.pi / 18; r = np.arange(.6, 2.2, .1)[:, None]; v = np.median(L[np.round(59.5 + r * np.sin(t) / .05).astype(int), np.round(59.5 + r * np.cos(t) / .05).astype(int)], axis=0) / f; k = int(v.argmin()); return bool(v[k] < .66 and min(v[(k + 4) % 36], v[(k - 4) % 36]) > v[k] + .12)
def debout(x, z, g, sur=False):
    """objet bas encore là sur la photo de 2023 ? Au soleil, son ombre touche son pied ; à l'ombre ou sous un arbre, on croit le plan"""
    im = ortho5.vue(x - 1.5, z - 1.5, x + 1.5, z + 1.5, .05, False).astype(np.float32); L = cv2.GaussianBlur(im.mean(2), (0, 0), 1.2); Y, X = np.mgrid[:60, :60]; d = np.hypot(X - 29.5, Y - 29.5) * .05; a = d > g / 2 + .3; f = float(np.median(L[a])); v = im[a].mean(0)
    if L.max() < 5 or f < 92 or v[1] > 1.12 * v[2] or np.percentile(L[a], 90) > 1.7 * max(np.percentile(L[a], 10), 1): return not sur
    k = np.arange(24) * math.pi / 12; r = g / 2 + .16; q = L[np.round(29.5 + r * np.sin(k) / .05).astype(int), np.round(29.5 + r * np.cos(k) / .05).astype(int)]; return bool(q.min() < .72 * f or abs(float(L[d < g * .3].mean()) - f) > .16 * f)
def secteur(I, J):
    t0 = time.time(); S = Source(I, J); P = pickle.load(open(f'{EQ}plan/{I}_{J}.pkl', 'rb')); R, B = P['R'], P['B']; x0, z0 = X0 + I * C, Z0 + J * C; shapely.prepare(R); shapely.prepare(B); INST, FEUX, PAN, PLA = [], [], [], []; n = collections.Counter(); V = P['voies']; Tv = STRtree([LineString(v['P']) for v in V]) if V else None; Bs = np.array([LineString(c) for l in lignes(seg(B.boundary, 60)) for c in np.array_split(np.asarray(l.coords), max(1, len(l.coords) // 10)) if len(c) > 1], object); Tb = STRtree(Bs) if len(Bs) else None; Rl = np.array([LineString(c) for l in lignes(seg(R.boundary, 40)) for c in np.array_split(np.asarray(l.coords), max(1, len(l.coords) // 10)) if len(c) > 1], object); Tr = STRtree(Rl) if len(Rl) else None; D = U([g for *_, g in P['ponts']]) if P['ponts'] else Polygon(); shapely.prepare(D); pose_ = collections.defaultdict(list); SO = ['plan']; COMPTE = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0]))   # type -> source -> [relevés, posés]
    EXC = lieux.exclus(); shapely.prepare(EXC)
    def ici(x, z): return x0 <= x < x0 + C and z0 <= z < z0 + C
    def pres(nom, x, z, d): return any((x - a) ** 2 + (z - b) ** 2 < d * d for a, b in pose_[nom])
    def pose(nom, x, z, k, var=0, ecart=None):
        if shapely.contains_xy(EXC, x, z): return False
        if ecart and pres(nom, x, z, ecart): return False
        pose_[nom].append((x, z))
        if ici(x, z): COMPTE[nom][SO[0]][1] += 1
        if ici(x, z): INST.append((nom, x, z, k, var, not D.is_empty and bool(shapely.contains_xy(D, x, z)))); n[nom] += 1
        return True
    def vu(nom, x, z, so=None):
        """un objet de plus dans la source (compté même s'il n'est pas posé)"""
        if so: SO[0] = so
        if ici(x, z): COMPTE[nom][SO[0]][0] += 1
    def rue(x, z):
        """(voie, abscisse, direction, unité vers l'axe, distance)"""
        k = int(Tv.nearest(Point(x, z))); v = V[k]; g = Tv.geometries[k]; s = g.project(Point(x, z)); a, b = g.interpolate(max(s - .6, 0)), g.interpolate(min(s + .6, g.length)); t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1; q = g.interpolate(s); d = np.array([q.x - x, q.y - z]); l = float(np.hypot(*d)); return v, s, t, (d / l if l > .05 else np.array([-t[1], t[0]])), l
    def mur(x, z, d=1.4):
        """façade la plus proche : (unité mur -> point, distance) ou None"""
        k = Tb.query_nearest(Point(x, z), max_distance=d) if Tb is not None else []
        if not len(k): return None
        g = Bs[int(k[0])]; e = g.interpolate(g.project(Point(x, z))); v = np.array([x - e.x, z - e.y]); l = float(np.hypot(*v)); return (v / l if l > 1e-3 else np.array([0, 1.])), l
    def bord(x, z, d=6.):
        """bordure la plus proche : (point, unité vers la chaussée, distance signée, > 0 hors chaussée)"""
        k = Tr.query_nearest(Point(x, z), max_distance=d) if Tr is not None else []
        if not len(k): return None
        g = Rl[int(k[0])]; e = g.interpolate(g.project(Point(x, z))); v = np.array([e.x - x, e.y - z]); l = float(np.hypot(*v)); dd = bool(shapely.contains_xy(R, x, z)); v = v / l if l > 1e-3 else np.array([0, 1.]); return (e.x, e.y), (-v if dd else v), (-l if dd else l)
    def hors(x, z, m=.45, lim=2.6):
        """écarte un objet de la chaussée et des murs ; None s'il n'a rien à faire là"""
        if shapely.contains_xy(B, x, z): return None
        b = bord(x, z)
        if b and b[2] < m:
            if b[2] < -lim: return None
            x, z = b[0][0] - b[1][0] * m, b[0][1] - b[1][1] * m
            if shapely.contains_xy(B, x, z): return None
        return x, z
    ROUL = [(LineString(v['P']), v) for v in V if v['t'] <= 6 and (v['p'].get('tunnel') or 'no') == 'no' and v['p'].get('motor_vehicle') != 'no']; Tf_ = STRtree([g for g, _ in ROUL]) if ROUL else None
    def en_file(x, z, r=.25):
        """au milieu d'une file où l'on roule ? une borne y est escamotable (baissée le jour) ou n'existe plus : on ne la dresse pas"""
        if Tf_ is None or not shapely.contains_xy(R, x, z): return False
        for i in Tf_.query(Point(x, z), 'dwithin', 9.):
            g, v = ROUL[int(i)]; p = v['p']; s_ = g.project(Point(x, z)); a_, b_ = g.interpolate(max(s_ - .5, 0)), g.interpolate(min(s_ + .5, g.length)); d_ = np.array([b_.x - a_.x, b_.y - a_.y]); d_ /= np.hypot(*d_) or 1; q_ = g.interpolate(s_); e_ = (x - q_.x) * -d_[1] + (z - q_.y) * d_[0]
            if s_ < .3 or s_ > g.length - .3: continue
            seul = p.get('oneway') in ('yes', '1', 'true', '-1') or p.get('junction') == 'roundabout'; nf = max(1, int(v['n'] or 1)); la = 3.1
            F_ = [(k_ - (nf - 1) / 2) * la for k_ in range(nf)] if seul else [0.] if nf < 2 else [sg_ * (k_ + .5) * la for k_ in range(max(1, nf // 2)) for sg_ in (1, -1)]
            if min(abs(e_ - q) for q in F_) < r + 1.05: return True
        return False
    # ---------- éclairage : candélabres levés, complétés par OpenStreetMap et par des consoles dans les rues qui n'ont rien ----------
    lam = []; aff, at = S.P.get('affp', (np.zeros((0, 3)), np.zeros(0, int))); eau = [g for c, m, t, g in P['classes'] if c == 'eau']; Te = STRtree([q for g in eau for q in polys(g)]) if eau else None; osm_l = [(g.x, g.y, p) for p, k, g, A in S.osm if k == 'P' and p.get('highway') == 'street_lamp' and dehors(p)]; To = cKDTree(np.array([[a, b] for a, b, _ in osm_l])) if osm_l else None
    def quartier(x, z): return 'vieux' if x < -230 and -1050 < z < 250 and x > -620 else 'centre' if -260 < x < 520 and -1250 < z < 420 else 'autre'
    def lampe(x, z, p):
        if any((x - a) ** 2 + (z - b) ** 2 < 9 for a, b in lam): return
        lam.append((x, z)); w = mur(x, z, .9); m = str(p.get('lamp_mount', '')) + str(p.get('support', '')); he = nombre(p.get('height')) or nombre(p.get('est_height')) or 0
        if 'ground' in m or he and he < 2: return
        if w is not None and w[1] < .75 or 'wall' in m:
            w = w or mur(x, z, 3.5)
            if w: pose('console', x - w[0][0] * (w[1] - .02), z - w[0][1] * (w[1] - .02), cap(w[0]))
            return
        if shapely.contains_xy(B, x, z): return
        v, s, t, d, l = rue(x, z); q = quartier(x, z); quai = Te is not None and len(Te.query(Point(x, z), 'dwithin', 26)) > 0; large_ = v['w']['left'][0] + v['w']['right'][0]
        nom = 'mat_crosse' if 'bent' in m or he >= 7 or (v['t'] <= 3 and l < large_ / 2 + 4 and not quai and q != 'vieux') else 'candelabre_double' if quai and l < 14 else 'candelabre' if q in ('centre', 'vieux') else 'mat_place' if l > large_ / 2 + 4 or he and he <= 5 else 'mat_crosse'
        pose(nom, x, z, cap(d))
    f7 = np.array([[x, z] for (x, z, y), a in zip(aff, at) if a // 64 == 7]).reshape(-1, 2); dense = rangees(f7)
    for (x, z, y), a in zip(aff, at):
        if a // 64 == 7 and (round(x, 2), round(z, 2)) in dense:            # cinq mâts ou plus tous les sept mètres : ce ne sont pas des réverbères. Une ombre haute sur la photo : colonne lumineuse ; sinon un projecteur encastré dans le sol
            vu('lampe', x, z, 'plan'); lam.append((x, z))
            if ombre_haute(x, z): pose('colonne_lumineuse', x, z, dense[(round(x, 2), round(z, 2))])
            continue
        if a // 64 == 7: vu('lampe', x, z, 'plan'); lampe(x, z, osm_l[To.query([x, z])[1]][2] if To is not None and To.query([x, z])[0] < 3.5 else {})
    for x, z, p in osm_l:
        vu('lampe', x, z, 'osm'); q = hors(x, z)
        if q: lampe(*q, p)
    SO[0] = 'deduit'; Tl = cKDTree(np.array(lam)) if lam else None; aj = []; Lb = np.array(lignes(B.boundary), object); TB = STRtree(Lb) if len(Lb) else None
    for v in V + [dict(P=A[0], t=8, pont=False, w=None) for p, k, g, A in S.osm if k == 'L' and p.get('highway') == 'pedestrian' and dehors(p) and not est_pont(p) and len(A[0]) > 1]:
        if v['pont'] or v['t'] in (0, 1, 7): continue
        g = LineString(v['P']); s = 8 + 6 * H(round(g.length, 1))
        while s < g.length:
            q = g.interpolate(s); a, b = g.interpolate(max(s - 1, 0)), g.interpolate(min(s + 1, g.length)); s += 24
            if Tl is not None and Tl.query([q.x, q.y])[0] < 18 or any((q.x - a_) ** 2 + (q.y - b_) ** 2 < 256 for a_, b_ in aj[-80:]): continue
            t = np.array([b.x - a.x, b.y - a.y]); t /= np.hypot(*t) or 1; N = np.array([[-t[1], t[0]], [t[1], -t[0]]]); f = rayons(np.array([[q.x, q.y]] * 2), N, Lb, TB, 14.); i = int(np.argmin(f))
            if f[i] < 13: e = N[i]; pose('console', q.x + e[0] * (f[i] - .02), q.y + e[1] * (f[i] - .02), cap(-e)); aj.append((q.x, q.y))
    # ---------- bancs ----------
    def banc(x, z, p, dossier, mat):
        if shapely.contains_xy(R, x, z) or shapely.contains_xy(B, x, z): return
        try: k = math.pi - math.radians(float(p.get('direction')))
        except (TypeError, ValueError):
            w = mur(x, z, 6)
            if w and w[1] < 6: k = cap(w[0])
            else: v, s, t, d, l = rue(x, z) if Tv is not None else (0, 0, 0, np.array([0, 1.]), 9); k = cap(d) if l > 6 else cap(-d)
        pose('banc_pierre' if any(q in mat for q in ('pierre', 'béton', 'stone', 'concrete', 'granite')) else 'banc' if dossier else 'banc_droit', x, z, k, ecart=1.2)
    for p, k, g, A in S.osm:
        if k == 'P' and p.get('amenity') == 'bench' and dehors(p): vu('banc', g.x, g.y, 'osm'); banc(g.x, g.y, p, p.get('backrest') != 'no', p.get('material', ''))
    for p, k, g, A in S.of.get('bancs', []): vu('banc', *A[0][0], 'metropole'); banc(*A[0][0], {}, p.get('dossier', False), p.get('materiau', '') or '')
    # ---------- objets de la Métropole ----------
    def simple(nom, x, z, dos_mur=False, ecart=1.5, vers_rue=True, var=0, marge=.45):
        q = hors(x, z, marge)
        if q is None: return False
        w = mur(*q, 1.3) if dos_mur else None; k = cap(w[0]) if w else (lambda r: cap(r[3]) if vers_rue else cap(-r[3]))(rue(*q)) if Tv is not None else 0; return pose(nom, *q, k, var, ecart)
    for p, k, g, A in S.of.get('corbeilles', []): vu('corbeille', *A[0][0], 'metropole'); simple('corbeille', *A[0][0], var={'S': 1, 'C': 2, 'B': 3}.get((p.get('referencemobilier') or 'S')[0], 0), vers_rue=False)
    for p, k, g, A in S.of.get('silos_verre', []): vu('silo', *A[0][0], 'metropole'); simple('silo', *A[0][0], ecart=1.4, marge=.9)
    for p, k, g, A in S.of.get('toilettes', []):
        x, z = A[0][0]; vu('sanisette', x, z, 'metropole')
        if not shapely.contains_xy(B, x, z) and (Tb is None or not len(Tb.query(Point(x, z), 'dwithin', 1.6))): simple('sanisette', x, z, ecart=6, marge=1.4)
    for p, k, g, A in S.of.get('bornes_fontaine', []): vu('fontaine', *A[0][0], 'metropole'); simple('fontaine', *A[0][0])
    for p, k, g, A in S.of.get('mobilier', []):
        f = p.get('famillemobilier') or ''; x, z = A[0][0]
        vu('abribus' if f.startswith('Abri') else 'sucette' if f.startswith('MU 2') else 'grande_affiche', x, z, 'metropole')
        if f.startswith('Abri'):
            q = hors(x, z, 1.4)
            if q is None: continue
            v, s, t, d, l = rue(*q); w = mur(*q, 3)
            if w and w[1] < 1.1: q = (q[0] + w[0][0] * (1.1 - w[1]), q[1] + w[0][1] * (1.1 - w[1]))
            pose('abribus', *q, cap(d), 1 if 'non' in f else 0, 5)
        elif f.startswith('MU 2'): simple('sucette', x, z, ecart=3, marge=.7)
        elif f.startswith('MU 8'): simple('grande_affiche', x, z, ecart=5, marge=1.2)
    for p, k, g, A in S.of.get('stationnement_velo', []):
        m = p.get('mobiliervelo') or ''
        if not m.startswith('Arceaux') or p.get('abrite'): continue
        nb = int(min(p.get('nbarceaux') or 4, 24)); x, z = A[0][0]; SO[0] = 'metropole'; COMPTE['arceau']['metropole'][0] += nb * ici(x, z); v, s, t, d, l = rue(x, z); sur = (p.get('localisation') or '') == 'Sur chaussée'
        b = bord(x, z, 5); o = np.array([x, z])
        if sur and b: o = np.array(b[0]) + np.asarray(b[1]) * 1.0                  # en rive de chaussée, à la place d'une voiture
        for i in range(nb):
            q = o + t * (i - (nb - 1) / 2) * .92
            if shapely.contains_xy(B, *q): continue
            pose('arceau', *q, cap(d) + math.pi / 2, ecart=.6)
    for p, k, g, A in S.of.get('velov', []):
        nb = int(min(p.get('nbbornettes') or 16, 30)); x, z = A[0][0]; COMPTE['velo_station']['metropole'][0] += nb * ici(x, z); vu('borne_velov', x, z); v, s, t, d, l = rue(x, z); b = bord(x, z, 5); o = np.array([x, z])
        if b and b[2] < 1: o = np.array(b[0]) + np.asarray(b[1]) * (1.1 if b[2] < 0 else -1.1)
        for i in range(nb):
            q = o + t * (i - (nb - 1) / 2) * .78
            if not shapely.contains_xy(B, *q): pose('velo_station', *q, cap(d), int(H(round(x), i) < .68), ecart=.5)
        pose('borne_velov', *(o + t * (nb / 2 + .4) * .78), cap(d))
    for p, k, g, A in S.of.get('entrees_metro', []): vu('totem_metro', *A[0][0], 'metropole'); simple('totem_metro', *A[0][0], ecart=4)
    for p, k, g, A in S.of.get('bornes_recharge', []): vu('borne_recharge', *A[0][0], 'metropole'); simple('borne_recharge', *A[0][0], ecart=2.5)
    for p, k, g, A in S.of.get('arrets', []):
        vu('poteau_arret', *A[0][0], 'metropole'); q = hors(*A[0][0])
        if q and not pres('abribus', *q, 9) and not any(c in str(p.get('desserte', '')) for c in ('T1:', 'T2:', 'T3:', 'T4:', 'T5:', 'T6:')): pose('poteau_arret', *q, cap(rue(*q)[3]) + math.pi / 2, ecart=3)
    SO[0] = 'photo'
    for nom, x, z, k in lieux.objets(I, J): vu(nom, x, z); pose(nom, x, z, k)
    # ---------- plan topographique : coffrets, incendie, potelets, bornes ----------
    for a, t in S.L.get('affe', []):
        if t // 64 != 2: continue
        SO[0] = 'plan'
        (cx, cz), (w, h), an = cv2.minAreaRect((a[:, :2] - a[0, :2]).astype(np.float32)); cx += a[0, 0]; cz += a[0, 1]; g = max(w, h)
        if .45 < g < 2.2 and not shapely.contains_xy(B, cx, cz) and not shapely.contains_xy(R, cx, cz): e = mur(cx, cz, 1.2); an = math.radians(an if w >= h else an + 90); u = np.array([-math.sin(an), math.cos(an)]); u = u if (e[0] if e else rue(cx, cz)[3]) @ u > 0 else -u; pose('armoire' if g > .9 else 'coffret', cx, cz, cap(u), ecart=.6)
    for (x, z, y), a in zip(aff, at):
        if a // 64 == 5:
            vu('borne_incendie', x, z, 'plan')
            w = mur(x, z, 1.5); q = hors(x, z)
            if q: pose('borne_incendie', *q, cap(w[0]) if w else cap(rue(*q)[3]), ecart=3)
    for a, t in S.L.get('habe', []):                                         # petits ronds et petits carrés en bord de trottoir : potelets et bornes
        if t != 3 or len(a) < 5: continue
        SO[0] = 'plan'
        q = a[:, :2]; m = (q.min(0) + q.max(0)) / 2; e = np.ptp(q, axis=0)
        if not .06 < e.max() < .75 or e.min() < .55 * e.max() or shapely.contains_xy(B, *m): continue
        (_, _), (l, w), an = cv2.minAreaRect((q - m).astype(np.float32)); g = math.sqrt(max(l * w, 0)); carre = Polygon(q).area > .93 * l * w > 0; b = bord(*m, 3.); an = -math.radians(an); x, z = m
        if any(np.hypot(*(m - np.array(c))) < .5 for c in lam): continue
        if g < .33:                                                         # tube ou fonte : au bord d'une chaussée ; sur la chaussée ce sont les clous d'un passage, à plat
            if b is None or not -.05 < b[2] < 2.6: continue
            if b[2] < .15: x, z = b[0][0] - b[1][0] * .25, b[0][1] - b[1][1] * .25
        elif not debout(*m, g, b is not None and b[2] < -.6) or b is not None and b[2] < -.5 and en_file(*m, g / 2): continue      # borne de pierre : partout où le plan la lève, sauf si la photo de 2023 montre un sol vide (en pleine chaussée : seulement si on l'y voit)
        if carre: pose('borne_cube' if g > .5 else 'borne_carree' if g > .24 else 'potelet', x, z, an, ecart=.45)
        else: pose('potelet' if g < .24 else 'borne_ronde' if g > .33 else 'borne_fonte', x, z, 0, ecart=.45)
    hp, ha = S.P.get('habp', (np.zeros((0, 3)), np.zeros(0, int))); hp = hp[np.asarray(ha, int) == 3][:, :2] if len(ha) else np.zeros((0, 2))      # potelets levés par un seul point ; serrés à moins de 85 cm, c'est une clôture
    if len(hp) > 1:
        dv = cKDTree(hp).query(hp, k=2)[0][:, 1]; SO[0] = 'plan'
        for (x, z), e in zip(hp, dv):
            b = bord(x, z, 3.)
            if e > .85 and b is not None and -.05 < b[2] < 2.6 and not shapely.contains_xy(B, x, z): pose('potelet', *((b[0][0] - b[1][0] * .25, b[0][1] - b[1][1] * .25) if b[2] < .15 else (x, z)), 0, ecart=.45)
    for p, k, g, A in S.osm:
        if k != 'P' and p.get('amenity') != 'toilets' or not dehors(p): continue
        c = g.centroid; x, z = c.x, c.y; a = p.get('amenity'); SO[0] = 'osm'
        if p.get('barrier') == 'bollard': vu('potelet', x, z); (shapely.contains_xy(B, x, z) or en_file(x, z) or pose('borne_pierre' if p.get('material') in ('stone', 'granite', 'concrete') else 'potelet', x, z, 0, ecart=.8))
        elif a == 'vending_machine' and p.get('vending') == 'parking_tickets': simple('horodateur', x, z, True, 3)
        elif a == 'post_box' and p.get('post_box:type') != 'wall' and p.get('indoor') != 'yes': simple('boite_lettres', x, z, True, 3)
        elif a == 'drinking_water' and p.get('indoor') != 'yes': simple('fontaine', x, z, ecart=6)
        elif p.get('emergency') == 'fire_hydrant' and p.get('fire_hydrant:type') not in ('underground', 'wall'): simple('borne_incendie', x, z, True, 6)
        elif p.get('advertising') == 'column': simple('colonne', x, z, ecart=5, marge=1.0)
        elif p.get('advertising') in ('poster_box', 'board', 'screen') and p.get('support', '') in ('', 'ground', 'pole', 'street_furniture'): simple('sucette', x, z, ecart=5, marge=.7)
        elif p.get('shop') == 'kiosk' or p.get('building') == 'kiosk': (Tb is None or not len(Tb.query(Point(x, z), 'dwithin', 1.6))) and simple('kiosque', x, z, ecart=6, marge=1.5)
        elif a == 'waste_basket': simple('corbeille', x, z, ecart=6)
        elif a == 'recycling' and p.get('recycling:glass_bottles') == 'yes' and p.get('recycling_type') == 'container': simple('silo', x, z, ecart=8, marge=.9)
        elif p.get('railway') == 'subway_entrance' and p.get('highway') != 'elevator': simple('totem_metro', x, z, ecart=12)
        elif p.get('highway') == 'bus_stop':
            q = hors(x, z)
            if q and not pres('abribus', *q, 10): pose('poteau_arret', *q, cap(rue(*q)[3]) + math.pi / 2, ecart=8)
    # potelets aux passages, là où le plan n'en a pas
    # ---------- feux : ceux du réseau, posés sur les vrais poteaux levés ----------
    pf = np.array([[x, z] for (x, z, y), a in zip(aff, at) if a // 64 == 6 and S.reseaux[a % 64] in ('ELECSLT', '00', 'ELEC')]).reshape(-1, 2); Tf = cKDTree(pf) if len(pf) else None; res = reseau(); pris = set()
    for f in res['feux']:
        if not (x0 - 12 <= f['x'] < x0 + C + 12 and z0 - 12 <= f['z'] < z0 + C + 12): continue
        for sg in f['sens']:
            COMPTE['feu']['osm'][0] += ici(f['x'], f['z'])
            t = np.array(f['t']) * sg; nn = np.array([-t[1], t[0]]); o = np.array([f['x'], f['z']]); best = None
            if Tf is not None:
                for i in Tf.query_ball_point(o + nn * 4, 6.5):
                    e = pf[i] - o; u, w = float(e @ t), float(e @ nn)
                    if w > 1 and -5 < u < 4 and i not in pris: best = min(best or (9e9,), (abs(u) + .3 * w, i))
            if best: pris.add(best[1]); q = pf[best[1]]; COMPTE['feu']['plan'][1] += ici(*q)
            else:
                q = next((o + nn * (r + .5) for r in np.arange(.6, 11, .3) if not shapely.contains_xy(R, *(o + nn * r))), None)
                if q is None or shapely.contains_xy(B, *q): continue
                COMPTE['feu']['deduit'][1] += ici(*q)
            h = hors(*q, .35, 1.2); q = h if h else q
            if ici(*q): FEUX.append([f['id'], round(float(q[0]), 2), round(float(q[1]), 2), round(cap(-t), 3)])
    # ---------- panneaux ----------
    pat = Patrimoine(S); ZONES = {'Zone 30': 'zone30', 'Zone de rencontre': 'zone20'}; nd = collections.defaultdict(list); [nd[q].append((k, i)) for k, v in enumerate(V) for i, q in enumerate(v['c'])]
    def axe(v, s, d=0.): i = min(max(int(np.searchsorted(v['st'], s)), 0), len(v['st']) - 1); N = np.asarray(v['N'][i]); return np.asarray(v['XZ'][i]) + N * d, np.array([N[1], -N[0]]), i
    def panneau(code, x, z, k, h=2.1, larg=.65):
        q = hors(x, z, .4)
        if q is None or not ici(*q) or (Tb is not None and len(Tb.query(Point(*q), 'dwithin', .3))) or any((q[0] - a[1]) ** 2 + (q[1] - a[2]) ** 2 < 2 for a in PAN): return
        PAN.append([code, round(q[0], 2), round(q[1], 2), round(k, 3), h, larg])
    for p, k, g, A in S.osm:
        if k != 'P' or p.get('highway') not in ('stop', 'give_way'): continue
        c = tuple(np.round(A[0][0], 3))
        if c not in nd: continue
        kk, i = nd[c][0]; v = V[kk]
        if v['pont']: continue
        s = v['s'][i]; sens = v['p'].get('oneway') in ('yes', '1'); av = p.get('direction') != 'backward' if p.get('direction') else (sens or s > v['s'][-1] / 2); o, t, j = axe(v, s); t = t if av else -t; w = v['w']['right' if av else 'left'][j]; nn = np.array([-t[1], t[0]]); panneau('stop' if p['highway'] == 'stop' else 'cedez', *(o + nn * (w + .5)), cap(-t), 2.15, .75)
    for kk, v in enumerate(V):
        if v['pont'] or v['t'] > 6: continue
        L = v['s'][-1]; sens = v['p'].get('oneway') in ('yes', '1'); ex = [any(V[a]['t'] <= 6 for a, _ in nd[v['c'][i]] if a != kk) for i in (0, -1)]
        if sens and L > 18 and v['p'].get('name'):
            if ex[1] and len(nd[v['c'][-1]]) >= 3: o, t, j = axe(v, L - 7); panneau('interdit', *(o - np.array([-t[1], t[0]]) * (v['w']['left'][j] + .5)), cap(t), 2.15, .65)
            if ex[0] and len(nd[v['c'][0]]) >= 3: o, t, j = axe(v, 8); panneau('unique', *(o + np.array([-t[1], t[0]]) * (v['w']['right'][j] + .5)), cap(-t), 2.15, .55)
        zo = lambda q: ZONES.get((pat.pres(Point(q), 6) or ({},))[0].get('reglementationzca')); a, b = zo(v['P'][0]), None
        if a and L > 25:                                                      # entrée de zone 30, de zone de rencontre : là où la voie d'avant n'y est pas
            b = {zo(np.asarray(V[c]['P'])[len(V[c]['P']) // 2]) for c, _ in nd[v['c'][0]] if c != kk and V[c]['t'] <= 6}
            if b and a not in b: o, t, j = axe(v, 6); panneau(a, *(o + np.array([-t[1], t[0]]) * (v['w']['right'][j] + .5)), cap(-t), 2.1, .7)
    for nom, code in (('livraisons', 'livraison'), ('pmr', 'handicap')):
        for p, k, g, A in S.of.get(nom, []): x, z = A[0][0]; b = bord(x, z, 6); (b and panneau(code, b[0][0] - b[1][0] * .5, b[0][1] - b[1][1] * .5, cap(rue(x, z)[2] * -1), 2.0, .5))
    # ---------- plaques de rue : vrai nom, sur la façade d'angle ----------
    vus = set()
    def plaque(nm, q, t):
        N = np.array([[-t[1], t[0]], [t[1], -t[0]]]); f = rayons(np.array([q, q]), N, Lb, TB, 16.)
        for e, d in zip(N, f):
            if not np.isfinite(d) or d > 15: continue
            w = Point(*(q + e * d)); g = Bs[int(Tb.nearest(w))]; s = g.project(w); p = g.interpolate(s); a, b = g.interpolate(max(s - .4, 0)), g.interpolate(min(s + .4, g.length)); m = np.array([b.x - a.x, b.y - a.y]); l = np.hypot(*m)
            if l < .3 or abs((m / l) @ t) < .85: continue
            m = np.array([-m[1], m[0]]) / l; m = m if m @ -e > 0 else -m; k = (nm, round(p.x / 14), round(p.y / 14))
            if k in vus: continue
            vus.add(k); x, z = p.x + m[0] * .03, p.y + m[1] * .03
            if ici(x, z): PLA.append([nm, round(x, 2), round(z, 2), round(cap(m), 3), 2.75])
    VOI = [(v['p'].get('name'), LineString(v['P']), v['c']) for v in V if v['p'].get('name') and not v['pont']] + [(p['name'], LineString(A[0]), [tuple(q) for q in np.round(A[0], 3)]) for p, k, g, A in S.osm if k == 'L' and p.get('name') and p.get('highway') in ('pedestrian', 'steps', 'footway') and dehors(p) and not est_pont(p) and len(A[0]) > 1]; cz = collections.Counter(q for _, _, c in VOI for q in set(c))
    for nm, g, c in VOI:
        if g.length < 12 or TB is None: continue
        for d_, ok in ((min(9, g.length / 3), cz[c[0]] > 1), (g.length - min(9, g.length / 3), cz[c[-1]] > 1)):
            if ok: q = g.interpolate(d_); a, b = g.interpolate(max(d_ - 1, 0)), g.interpolate(min(d_ + 1, g.length)); t = np.array([b.x - a.x, b.y - a.y]); plaque(nm, np.array([q.x, q.y]), t / (np.hypot(*t) or 1))
    noms = sorted({q[0] for q in INST}); T = np.zeros((len(INST), 4), np.uint16)
    for i, (nom, x, z, k, var, pt) in enumerate(INST): T[i] = [min(65535, round((x - x0) * 100)), min(65535, round((z - z0) * 100)), int(round((k % (2 * math.pi)) / (2 * math.pi) * 65536)) % 65536, noms.index(nom) | (var << 8) | (int(pt) << 15)]
    T = T[np.argsort(T[:, 3], kind='stable')]; f = os.environ.get('SOL_SORTIE', RAC + '/public/ville/sol') + f'/m_{I}_{J}.pk'; paquet.ecrit(f + '.tmp', {'meta': (dict(types=noms, n=len(T), feux=FEUX, panneaux=PAN, plaques=PLA, compte={k: {a: [int(c) for c in b] for a, b in v.items()} for k, v in COMPTE.items()}), 'json.gz'), 'inst': (T, 'bin.gz')}); os.replace(f + '.tmp', f); print(I, J, dict(n), 'feux', len(FEUX), 'panneaux', len(PAN), 'plaques', len(PLA), round(time.time() - t0, 1), 's', os.path.getsize(f) // 1024, 'Ko', flush=True)
if __name__ == '__main__':
    for a in sys.argv[1:]: secteur(*map(int, a.split('_')))
