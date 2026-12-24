"""Un monument : maquette + annexes + relief ajouté -> fichiers proches et lointains."""
import os, sys, json, pickle
from numba import njit, prange
from shapely.geometry import box as _box
from shapely import affinity, contains_xy
from soupe import *; from maquette import *; from liste import *; from plans import *; from formes import *
from plans import _tri
import atlas

ICI = os.path.dirname(os.path.abspath(__file__)); JEU = os.path.abspath(os.path.join(ICI, '../..'))


class Monument:
    def __init__(m, cle, nom, fichier, genre='batiment', ids=(), numero=0):
        m.cle, m.nom, m.genre, m.numero = cle, nom, genre, numero
        m.surfs = charge(REM + fichier + '.pkl') if fichier else []
        m.s = en_soupe(m.surfs, garde_sol=False) if m.surfs else Soupe()
        if not m.surfs: m.s.ty, m.s.fid = np.zeros(0, '<U1'), np.zeros(0, int)
        m.annexes(ids)
        m.ajouts = []
        m.net = True; m.taille = 4096 if genre == 'batiment' else 2048; m.dens_mur, m.dens_toit = 26, 9; m.cible = 205; m.k_eq = .5; m.cell = 512
        m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .66, .36), force=1.0)     # couleurs de l'éclairage nocturne
        m.fenetres = cle in ANCIENS                                            # bâtiments anciens : fenêtres et portes redessinées au net (details.menuiserie)
        m.redresse = []                                                        # corrections mesurées au laser 2023 : fonctions P (n,3) -> P appliquées à tout, une fois le dessin fini
        m._F = None; m.ech = {}; m.mur_auto = None; m.cours = False; m.annexe_mode = 'photo' if cle in VILLE else 'ordonnance'

    # --- bâtiments ordinaires liés mais absents de la maquette soignée ---
    def annexes(m, ids):
        """ne garde du bâtiment ordinaire que les corps situés hors de la maquette soignée (plus de 25 m² au sol, plus de 5,5 m de haut)"""
        if not ids: return
        from shapely.geometry import Polygon
        from shapely.ops import unary_union
        plan = lambda s: unary_union([Polygon(p[:, [0, 2]]).buffer(.05) for p in s.P[np.abs(s.normales()[:, 1]) > .1]])
        g = plan(m.s).buffer(.5, join_style=2)
        for a, b in ids:
            q = en_soupe(ordinaire(a, b)); c = q.centres(); n = q.normales(); e = c - n * [[1, 0, 1]] * .4                                         # point un peu à l'intérieur du mur
            k = np.zeros(len(q), bool)
            for z in polys(plan(q).difference(g).buffer(-.6, join_style=2).buffer(.6, join_style=2)):
                if z.area < 25: continue
                j = contains_xy(z.buffer(.35, join_style=2), e[:, 0], e[:, 2])
                if j.any() and q.P[j][..., 1].max() - q.P[j][..., 1].min() > 5.5: k |= j
            lo, hi = m.s.boite()
            if hi[1] - lo[1] > 35 and k.any():                                      # tour : les murs de la même tour, relevés à un mètre près dans la maquette ordinaire, ne sont pas une annexe
                from shapely import distance, points
                k &= ~((distance(g, points(c[:, 0], c[:, 2])) < 5) & (c[:, 1] > lo[1] + .3 * (hi[1] - lo[1])))
            if k.any():
                r = q.prend(k); r.ty = q.ty[k]; r.fid = q.fid[k] + 100000; ty = np.concatenate([m.s.ty, r.ty]); fid = np.concatenate([m.s.fid, r.fid])
                m.s = joint([m.s, r]); m.s.ty, m.s.fid = ty, fid; print('  annexe', b, len(r), 'triangles', round(r.aires().sum()), 'm²')

    def corrige(m):
        """applique les corrections de forme (exactitude.py, comparaison au laser) à la maquette et aux pièces ajoutées"""
        L, m.redresse = m.redresse, []
        for fn in L:
            for s in (m.s, *m.ajouts, *getattr(m, 'solides', [])):
                if len(s): s.P = fn(s.P.reshape(-1, 3)).reshape(-1, 3, 3)
        if L: m._F = None

    # --- façades ---
    @property
    def F(m):
        if m._F is None: m._F = facades(m.s, 1.5, masque=m.s.K < 9)
        return m._F

    def facade(m, az, x=None, z=None, y=None, L=None, i=0):
        """façade par azimut et position approchée du centre"""
        c = []
        for f in m.F:
            if abs((f.az - az + 180) % 360 - 180) > 6: continue
            if L and abs(f.L - L) > 1.2: continue
            d = np.hypot(f.centre[0] - x, f.centre[2] - z) if x is not None else 0
            if y is not None: d += abs(f.centre[1] - y)
            c.append((d if x is not None else -f.aire, id(f), f))
        if L: c = [(d_ + 1e6 * (abs(f.L - L) > .3), i_, f) for d_, i_, f in c]                        # la bonne longueur d'abord
        c.sort(key=lambda q: q[:2]); return c[i][2]

    def sculpte(m, f, couches):
        m.s.K[f.idx] = 1; q = sculpte(f, couches, mappe=m.mappe); q.K[:] = 0; q.L[:] = 0; m.ajouts.append(q); return q

    def ajoute(m, s, mat=None, tex=None, K=None, L=None, O=1, teinte=None):
        s.matiere(mat, L, None, K, O)
        if teinte is not None: s.teinte(teinte)
        if tex is not None: m.mappe(s, tex)
        s.G[:] = s.L < 1; m.ajouts.append(s); return s

    # --- pièces posées sur une façade ---
    def corniche(m, f, u0, u1, v, h, e, profil=corniche_classique, w=0., L=0, tex=None, bouts=True):
        """moulure horizontale : bas à la hauteur v, saillie e ; prend la photo à plat (ou l'échantillon tex)"""
        y = min(max(v + h * .5, f.y0 + .06), f.y1 - .06); li = LineString([(u0, y), (u1, y)]).intersection(f.union.buffer(.25)); seg = []
        for l in getattr(li, 'geoms', [li]):
            if l.is_empty or l.length < .15: continue
            a, b = l.bounds[0], l.bounds[2]; seg.append((u0 if a < .3 or a - u0 < .3 else a, u1 if u1 - b < .3 or b > f.L - .3 else b))
        if not seg: return None
        s = joint([moulure(f.chemin(a, b, v, w), profil(h, e), bouts=bouts) for a, b in seg])
        return m.ajoute(m.mappe(s, tex) if tex else m.projette(s, f, v + h / 2), L=L)

    def rampant(m, f, a, b, h, e, w=0., profil=corniche_classique, tex=None, L=0):
        """moulure le long d'une pente du pignon, de a à b (repère façade)"""
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; l = np.linalg.norm(d); d /= l; n = np.array([-d[1], d[0]]); n = n if n[1] > 0 else -n
        p = np.array(profil(h, e)); G = np.stack([f.p3(np.broadcast_to(q, (len(p), 2)) + n * p[:, 1:], w + p[:, 0]) for q in (a, b)])
        s = grille(G); c = s.centres() - f.p3((a + b) / 2, w)
        if (s.normales() * f.n).sum() < 0: s.P = s.P[:, ::-1]
        return m.ajoute(m.mappe(s, tex) if tex else m.projette(s, f), L=L)

    def demicolonne(m, f, u, v0, v1, r, w=0., n=10, ordre=None, tex=None, L=0):
        if ordre: s = colonne(v1 - v0, r, 2 * n, ordre)
        else: s = tour([(r, 0), (r, v1 - v0)], n, secteur=(0, np.pi))
        s = m.en_place(s, f, u, v0, w); return m.ajoute(m.mappe(s, tex) if tex else m.projette(s, f), L=L)

    def bosse(m, f, zone, amp, pas=.1, w=0., flou=1.2, base=None):
        """sculpture : la photo éclairée de face devient un relief"""
        px = .03; 
        if not hasattr(f, '_ph') or f._px != px: f._ph = f.photo(px); f._px = px
        g = cv2.cvtColor(f._ph[0], cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; k = pas / px; g = cv2.GaussianBlur(g, (0, 0), k * flou * .6); g = g - .55 * cv2.GaussianBlur(g, (0, 0), k * 7)
        u0, v0, u1, v1 = zone.bounds; U_, V_ = np.meshgrid(np.arange(u0, u1 + pas, pas), np.arange(v0, v1 + pas, pas)); x = (U_ / px).clip(0, g.shape[1] - 1).astype(int); y = ((f.y1 - V_) / px).clip(0, g.shape[0] - 1).astype(int); q = g[y, x]
        lo, hi = np.percentile(q, 5), np.percentile(q, 95); q = ((q - lo) / (hi - lo + 1e-6)).clip(0, 1)
        from shapely import distance, points
        d = distance(zone.boundary, points(U_, V_)); q = q * np.clip(d / (2 * pas), 0, 1) + (0 if base is None else 0)
        G = f.p3(np.stack([U_, V_], -1), w + .015 + q * amp); s = grille(G.transpose(1, 0, 2))
        c = s.centres(); uv = f.plan(c); s = s.prend(contains_xy(zone, uv[:, 0], uv[:, 1]))
        if not len(s): return None
        if (s.normales() * f.repere(uv[contains_xy(zone, uv[:, 0], uv[:, 1]), 0])[1]).sum() < 0: s.P = s.P[:, ::-1]
        s.A[:] = 70; return m.ajoute(m.projette(s, f))

    def escalier(m, k, h=.165, tex=None):
        """remplace des pentes photographiées par de vraies marches (vue de près)"""
        from shapely.geometry import Polygon
        from shapely.ops import unary_union
        k = np.nonzero(k)[0]; n = m.s.normales(); reste = set(k.tolist())
        while reste:
            i = max(reste, key=lambda j: m.s.aires()[j]) if len(reste) < 400 else next(iter(reste)); ni = n[i]; d = m.s.centres()[i] @ ni
            g = [j for j in reste if n[j] @ ni > .996 and abs(m.s.centres()[j] @ ni - d) < .15]; reste -= set(g)
            zone = unary_union([Polygon(m.s.P[j][:, [0, 2]]).buffer(.02, join_style=2) for j in g]).buffer(-.02, join_style=2)
            pente = -ni[[0, 2]] / ni[1]; gl = np.linalg.norm(pente); mont = pente / gl; P0 = m.s.P[i][0]   # y = P0.y + pente·(xz-P0.xz)
            y = lambda q: P0[1] + (q - P0[[0, 2]]) @ pente
            Y = m.s.P[g][..., 1]; y0, y1 = Y.min(), Y.max(); q0 = np.array([zone.centroid.x, zone.centroid.y]); lat = np.array([-mont[1], mont[0]]); nb = max(1, int(round((y1 - y0) / h))); hh = (y1 - y0) / nb
            A = np.linalg.lstsq(np.c_[m.s.P[i][:, [0, 2]] - q0, np.ones(3)], m.s.U[i], rcond=None)[0]; uv = lambda q: np.c_[q - q0, np.ones(len(q))] @ A
            def ligne(yy): return q0 + mont * ((yy - y(q0)) / gl)
            S = []
            for e in range(nb):
                a, b = ligne(y0 + e * hh), ligne(y0 + (e + 1) * hh); bande = Polygon([a - lat * 80, a + lat * 80, b + lat * 80, b - lat * 80])
                for p in polys(zone.intersection(bande)):
                    if p.area < 5e-3: continue
                    v = _tri(p).reshape(-1, 2); q = np.stack([v[:, 0], np.full(len(v), y0 + (e + 1) * hh), v[:, 1]], 1).reshape(-1, 3, 3); u = uv(v).reshape(-1, 3, 2)
                    t = Soupe(q, u, m.s.T[i], m.s.M[i], O=1, A=20.); r = t.normales()[:, 1] < 0; t.P[r] = t.P[r][:, ::-1]; t.U[r] = t.U[r][:, ::-1]; S.append(t)
                li = zone.intersection(LineString([a + mont * 1e-3 - lat * 80, a + mont * 1e-3 + lat * 80]))
                for l in (getattr(li, 'geoms', [li])):
                    if l.is_empty or l.geom_type != 'LineString' or l.length < .02: continue
                    c = np.array(l.coords); u = uv(c); u2 = uv(c + mont * hh / gl * .5); ya, yb = y0 + e * hh, y0 + (e + 1) * hh
                    Q = np.array([[c[0][0], ya, c[0][1]], [c[-1][0], ya, c[-1][1]], [c[-1][0], yb, c[-1][1]], [c[0][0], yb, c[0][1]]]); V = np.array([u[0], u[-1], u2[-1], u2[0]])
                    t = Soupe(Q[[[0, 1, 2], [0, 2, 3]]], V[[[0, 1, 2], [0, 2, 3]]], m.s.T[i], m.s.M[i], O=1, A=20.)
                    if (t.normales()[0][[0, 2]] @ mont) > 0: t.P = t.P[:, ::-1]; t.U = t.U[:, ::-1]
                    S.append(t)
            dessus = joint(S); dessus = dessus.prend(dessus.normales()[:, 1] > .9); m.solides = [*getattr(m, 'solides', []), dessus]          # chaque marche porte le joueur
            fond = m.s.prend(np.array(g)); fond.P[..., 1] -= hh * 1.05; S.append(fond); m.s.K[g] = 1; s = joint(S).matiere(K=0, L=0)
            m.ajoute(m.mappe(s, tex) if tex else s, L=0)

    def bute(m, img, seuil=235):
        """silhouette : tout ce qui n'est pas le blanc relié au bord de l'image"""
        b = (cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) >= seuil).astype(np.uint8); b = np.pad(b, 1, constant_values=1); n, lab = cv2.connectedComponents(b, connectivity=4)
        k = (lab != lab[0, 0])[1:-1, 1:-1].astype(np.uint8); k = cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(k)
        return (lab == 1 + st[1:, 4].argmax()).astype(np.uint8) * 255

    def retire(m, k): m._F = None; m.s.K[k] = 9                                                 # triangle de maquette supprimé partout

    def proche_cache(m, k): m.s.K[k] = 1

    def cour(m, f):
        """vrai si la façade donne sur une cour intérieure"""
        from shapely.geometry import Polygon, Point
        if not hasattr(m, '_ext'):
            e = [x for x in json.load(open(os.path.join(JEU, 'public/ville/monuments/emprises.json'))) if x['cle'] == m.cle]
            if e: m._ext = [Polygon(p) for p in [e[0]['polygone'], *[a['polygone'] for a in e[0]['autres']]]]
            else:                                                                  # pas encore inscrit : contour des toits de la maquette
                from shapely.ops import unary_union
                m._ext = [Polygon(p.exterior) for p in polys(unary_union([Polygon(t[:, [0, 2]]).buffer(.05) for t in m.s.P[np.abs(m.s.normales()[:, 1]) > .1]]))]
        q = f.centre + f.n * 3.5; return any(p.buffer(.5).contains(Point(q[0], q[2])) for p in m._ext)

    # --- matière des pièces ajoutées : échantillon pris dans la photo d'une façade ---
    def echantillon(m, nom, f, u0, v0, u1, v1, flou=.12, px=.04):
        if not hasattr(f, '_ph'): f._ph = f.photo(px); f._px = px
        im, M_ = f._ph; z = np.s_[int((f.y1 - v1) / f._px):int((f.y1 - v0) / f._px), int(u0 / f._px):int(u1 / f._px)]; a = im[z].copy(); k = cv2.erode(M_[z], np.ones((3, 3), np.uint8)) > 0
        if k.any() and not k.all(): a[~k] = np.median(a[k], 0)                                      # hors du mur : pas de pixels vides dans l'échantillon
        if m.k_eq and min(a.shape[:2]) > 6: a = egalise(a, f._px, m.k_eq, m.cible)                 # même traitement que les façades : teintes raccordées
        a = cv2.resize(a, (96, 96), interpolation=cv2.INTER_AREA); a = cv2.GaussianBlur(cv2.copyMakeBorder(a, 24, 24, 24, 24, cv2.BORDER_REFLECT), (0, 0), 2)[24:-24, 24:-24]
        m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return nom

    def uni(m, nom, rvb, bruit=6):
        r = np.random.default_rng(len(nom)); a = np.full((48, 48, 3), rvb[::-1], float) + cv2.GaussianBlur(r.normal(0, bruit * 4, (48, 48, 1)), (0, 0), 3)[..., None]
        m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return nom

    def mappe(m, s, nom):
        t = m.ech[nom]; h, w = pixels(t).shape[:2]; s.T[:] = t
        c = s.P.reshape(-1, 3); lo, hi = c.min(0), c.max(0); d = np.maximum(hi - lo, 1e-6); e = max(4., d.max())
        n = s.normales(); hz = s.P[..., 0] + s.P[..., 2]
        u = (np.mod((hz - hz.min(1, keepdims=True)) , 1e9)); b = hz.min(1) / e; v = s.P[..., 1]
        uu = _miroir(b)[:, None] * .9 + u / e * .1; vv = (v - lo[1]) / e
        s.U = np.stack([(uu.clip(0, 1) * .94 + .03) * w, (1 - (vv.clip(0, 1) * .94 + .03)) * h], -1); return s

    def projette(m, s, f, vref=None):
        """prend la photo de la façade f, projetée à plat, sur une pièce ajoutée"""
        x = f.plan(s.P); c_ = x.mean(1); c_ = c_ if vref is None else np.c_[c_[:, 0], np.full(len(c_), vref)]; r = f.quelle(c_)
        for i, (g, t, A) in enumerate(f.reg):
            k = r == i
            if not k.any(): continue
            b = g.bounds; y = x[k]; y[..., 0] = y[..., 0].clip(b[0] + .05, b[2] - .05); y[..., 1] = y[..., 1].clip(b[1] + .05, b[3] - .05)
            s.U[k] = np.concatenate([y, np.ones(y.shape[:2] + (1,))], -1) @ A; s.T[k] = t
        return s

    def en_place(m, s, f, u, v, w=0.):
        """pièce modélisée face à +z -> posée sur la façade au point (u,v), à la distance w"""
        a, n = f.repere(u); R_ = np.stack([a, UP, n], 1); return s.bouge(R_, f.p3([u, v], w))

    def socle(m, tex=None):
        """prolonge les murs jusqu'au sol du jeu quand la maquette s'arrête au-dessus"""
        from shapely.geometry.polygon import orient
        m.corrige(); hs = relief()
        S = []
        for f in m.F:
            if f.L < .3: continue
            for p in polys(f.union):
                c = np.array(orient(p, 1.).exterior.coords)
                for a, b in zip(c[:-1], c[1:]):
                    if b[0] - a[0] < .15: continue
                    n = max(1, int((b[0] - a[0]) / 3)); t = np.linspace(0, 1, n + 1)[:, None]; q = a + (b - a) * t; P = f.p3(q, np.zeros(len(q))); g = hs(P[:, 0] + f.n[0] * .7, P[:, 2] + f.n[2] * .7); g = np.where(np.isnan(g), P[:, 1], g)
                    if (P[:, 1] - g).max() < .04 or (P[:, 1] - g).min() > 3.2: continue
                    bas = np.minimum(P[:, 1], g - .35); Q = P.copy(); Q[:, 1] = bas; s = grille(np.stack([Q, P], 1))
                    if (s.normales() @ f.n).mean() < 0: s.P = s.P[:, ::-1]
                    S.append(s)
        if S:
            s = joint(S); s.O[:] = 0; nom = tex or ('pierre' if 'pierre' in m.ech else 'defaut')
            if nom not in m.ech: m.uni('defaut', (196, 188, 172))
            m.ajoute(m.mappe(s, nom), 'taille', L=2, O=0); print('  socle', len(s), 'triangles')

    # --- assemblage ---
    def tout(m):
        m.corrige(); k = m.s.K < 9; b = m.s.prend(k); m.classe(b, m.s.ty[k]); r = joint([b, *m.ajouts])
        q = r.T < 0
        if q.any():
            if 'defaut' not in m.ech: m.uni('defaut', (196, 188, 172))
            z = r.prend(q); m.mappe(z, 'defaut'); r.U[q] = z.U; r.T[q] = z.T
        return r

    def classe(m, s, ty):
        """matière des toits d'après la couleur de la photo"""
        n = s.normales()[:, 1]
        toit = (ty == 'R') & (n > .08) & (s.M == 0)
        cache = {}
        for i in np.nonzero(toit)[0]:
            t = s.T[i]
            if t < 0: continue
            k = (t, tuple(np.round(s.U[i].mean(0) / 40)))
            if k not in cache:
                im = pixels(t); h, w = im.shape[:2]; c = s.U[i].mean(0); x, y = int(c[0]) % w, int(c[1]) % h
                b, g, r = im[max(0, y - 10):y + 10, max(0, x - 10):x + 10].reshape(-1, 3).mean(0)
                cache[k] = 'metal_toit' if (g > r + 6 and g > b - 4) else 'tuile' if r > b + 14 else 'ardoise' if max(r, g, b) < 105 else 'metal_toit'
            s.M[i] = IDM[cache[k]]


class Relief:
    """sol et tabliers de ponts du jeu : secteurs fins ville/relief/r_I_J.pk quand ils existent, sinon l'ancien relief.pk du centre, sinon loin.pk (16 m)"""
    def __init__(r):
        sys.path.insert(0, os.path.join(JEU, 'tools/ville')); from paquet import lit
        r.lit, r.D, r.c = lit, os.path.join(JEU, 'public/ville/'), {}; r.u = r.ouvre('relief.pk'); r.l = r.ouvre('relief/loin.pk')

    def ouvre(r, f):
        if not os.path.exists(r.D + f): return None
        k = r.lit(r.D + f); q = k['meta']; n = q.get('n'); nx, nz = (n, n) if n else (q['nx'], q['nz']); e = lambda c: np.frombuffer(bytes(k[c]), '<i2').reshape(nz, nx) if c in k else None      # entiers d'origine, convertis à la lecture : mémoire divisée par huit
        return dict(x0=q['x0'] if 'x0' in q else -1280 + q['I'] * 512, z0=q['z0'] if 'z0' in q else -2176 + q['J'] * 512, pas=q['pas'], nx=nx, nz=nz, ech=q['ech'], h=e('h'), brut=e('p'), p=None)

    def tablier(r, g):
        """hauteurs des tabliers, prolongées de deux cases ; calculées à la première demande"""
        if g['p'] is None and g['brut'] is not None:
            p = g['brut'].astype(np.float32) * g['ech']; p[g['brut'] == -32768] = np.nan
            for _ in range(2):
                t = np.zeros(p.shape, np.float32); c = np.zeros(p.shape, np.uint8)
                for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)): v = np.roll(p, d, a); k = ~np.isnan(v); t[k] += v[k]; c += k
                k = np.isnan(p) & (c > 0); p[k] = t[k] / c[k]
            g['p'] = p; g['brut'] = None
        return g['p']

    def grilles(r, x, z):
        """[(masque, grille)…] du plus fin au plus grossier"""
        I, J = np.floor((x + 1280) / 512).astype(int), np.floor((z + 2176) / 512).astype(int); reste = np.ones(len(x), bool); out = []
        for i, j in {(a, b) for a, b in zip(I.tolist(), J.tolist())}:
            if (i, j) not in r.c: r.c[i, j] = r.ouvre(f'relief/r_{i}_{j}.pk')
            if r.c[i, j]: k = (I == i) & (J == j); out.append((k, r.c[i, j])); reste &= ~k
        if r.u and reste.any(): k = reste & (x >= r.u['x0']) & (x <= r.u['x0'] + (r.u['nx'] - 1) * r.u['pas']) & (z >= r.u['z0']) & (z <= r.u['z0'] + (r.u['nz'] - 1) * r.u['pas']); out.append((k, r.u)); reste = reste & ~k
        if r.l and reste.any(): out.append((reste.copy(), r.l)); reste[:] = False
        r.trou = reste; return out

    def lis(r, x, z, c, G=None):
        x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float)); s = x.shape; x, z = x.reshape(-1), z.reshape(-1); y = np.full(len(x), np.nan)
        for k, g in G or r.grilles(x, z):
            h = g['h'] if c == 'h' else r.tablier(g) if k.any() else None
            if h is None or not k.any(): continue
            u = ((x[k] - g['x0']) / g['pas']).clip(0, g['nx'] - 1.01); v = ((z[k] - g['z0']) / g['pas']).clip(0, g['nz'] - 1.01); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; f = g['ech'] if c == 'h' else 1.
            V = np.stack([h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]], 1) * f; w = np.stack([(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], 1) + 1e-6; w[np.isnan(V)] = 0; t = w.sum(1); y[k] = np.where(t > 1e-5, (np.nan_to_num(V) * w).sum(1) / np.maximum(t, 1e-9), np.nan)
        if c == 'p' and G is None and r.u and np.isnan(y).any(): u = r.u; k = np.isnan(y) & (x >= u['x0']) & (x <= u['x0'] + (u['nx'] - 1) * u['pas']) & (z >= u['z0']) & (z <= u['z0'] + (u['nz'] - 1) * u['pas']); y[k] = r.lis(x, z, 'p', [(k, u)])[k]
        return y.reshape(s)

    def __call__(r, x, z): return r.lis(x, z, 'h')


_rel = None
def relief():
    global _rel
    if _rel is None: _rel = Relief()
    return _rel


def pont_at(xz):
    """hauteur de la chaussée des ponts dessinée par l'équipe rues ; nan où il n'y a pas de tablier"""
    xz = np.asarray(xz, float); return relief().lis(xz[:, 0], xz[:, 1], 'p')


def tranche(s, ax, pas):
    """coupe tous les triangles par des plans verticaux perpendiculaires à ax (xz), tous les `pas` mètres"""
    ax = np.array([ax[0], 0, ax[1]]); d = s.P @ ax
    for x in np.arange(np.ceil(d.min() / pas) * pas + .37, d.max(), pas):
        d = s.P @ ax - x; k = (d.min(1) < -1e-4) & (d.max(1) > 1e-4)
        if not k.any(): continue
        g = s.prend(~k); T = s.prend(k); D = d[k]; N = []
        for signe in (1, -1):
            E = D * signe; pos = E > 0; un = pos.sum(1) == 1
            for cas, q in ((1, un), (2, ~un)):
                if not q.any(): continue
                t = T.prend(q); e = E[q]; r = np.arange(len(t)); i0 = (pos[q] if cas == 1 else ~pos[q]).argmax(1); i1, i2 = (i0 + 1) % 3, (i0 + 2) % 3
                f1 = (e[r, i0] / (e[r, i0] - e[r, i1]))[:, None]; f2 = (e[r, i0] / (e[r, i0] - e[r, i2]))[:, None]
                pt = lambda A: (A[r, i0], A[r, i1], A[r, i2], A[r, i0] + (A[r, i1] - A[r, i0]) * f1, A[r, i0] + (A[r, i2] - A[r, i0]) * f2)
                if cas == 1:
                    z = t.copie()
                    for c in ('P', 'U', 'C'): a, b1, b2, m1, m2 = pt(getattr(t, c)); setattr(z, c, np.stack([a, m1, m2], 1))
                    N.append(z)
                else:
                    z, y = t.copie(), t.copie()
                    for c in ('P', 'U', 'C'): a, b1, b2, m1, m2 = pt(getattr(t, c)); setattr(z, c, np.stack([m1, b1, b2], 1)); setattr(y, c, np.stack([m1, b2, m2], 1))
                    N += [z, y]
        s = joint([g, *N]); s = s.prend(s.aires() > 1e-7)
    return s


def _miroir(x): x = np.mod(x, 2.); return np.where(x > 1, 2 - x, x)


# --- nettoyage des photos ---
def egalise(im, px, k=.5, cible=205, toit=False, seuil=.42, garde=None):
    """retire la lumière incrustée dans les photos : couche de base à bords nets (bilatéral), ramenée à la teinte claire du mur. garde : pixels à ne pas toucher (vitres)"""
    k = min(1., k * 1.7)
    if min(im.shape[:2]) < 6: return im
    a = im.astype(np.float32) / 255; m = ~((a > .985).all(-1) | (a < .012).all(-1))
    if m.sum() < 30: return im
    lab = cv2.cvtColor(a, cv2.COLOR_BGR2LAB); L0 = np.percentile(lab[..., 0][m], 78); clair = m & (lab[..., 0] > .6 * L0); med = np.median(lab[clair], 0) if clair.sum() > 30 else np.median(lab[m], 0)
    f = max(1, int(round(.10 / px))); H, W = im.shape[:2]; pet = lambda x: cv2.resize(x, (max(2, W // f), max(2, H // f)), interpolation=cv2.INTER_AREA)
    q = lab.copy(); q[~m] = med; p = pet(q); s = max(2., (1.3 if toit else 1.0) / (px * f)); r = int(min(25, 2.2 * s)) | 1
    base = cv2.bilateralFilter(p, r, 11., s); base = cv2.bilateralFilter(base, r, 9., s)
    # remontée à pleine définition guidée par l'image : pas de halo le long des ombres
    B = cv2.resize(base, (W, H), interpolation=cv2.INTER_LINEAR); fin = cv2.GaussianBlur(q, (0, 0), max(.8, .035 / px)); w0 = np.exp(-((fin[..., :1] - B[..., :1]) ** 2) / 60); near = cv2.resize(base, (W, H), interpolation=cv2.INTER_NEAREST); B = B * w0 + (fin * .6 + near * .4) * (1 - w0)
    b0 = B[..., 0]; t = np.clip((b0 / max(L0, 1) - seuil) / .16, 0, 1); t = t * t * (3 - 2 * t)                      # vitres, portes et ardoises sombres épargnées
    dc = np.hypot(B[..., 1] - med[1], (B[..., 2] - med[2]) * .8); t = t * np.exp(-(np.maximum(dc - 5, 0) / 11) ** 2)                        # autre matière : épargnée
    if garde is not None: t = t * (1 - garde)
    out = lab.copy(); g = np.clip(L0 / np.maximum(b0, 1), .8, 2.2); out[..., 0] = lab[..., 0] * (1 + (g - 1) * k * t)
    for c in (1, 2): out[..., c] += .85 * k * t * (med[c] - B[..., c])
    p88 = np.percentile(out[..., 0][m], 88); but = cible / 255 * 100; out[..., 0] *= np.clip(but / max(p88, 1), .55, 1.35); x = out[..., 0]; out[..., 0] = np.where(x > but, but + (x - but) * .35, x)
    return (cv2.cvtColor(out, cv2.COLOR_LAB2BGR).clip(0, 1) * 255 + .5).astype(np.uint8)

# --- occlusion par lancer de rayons ---
@njit(cache=True)
def _bvh(P):
    n = len(P); lo = np.empty((n, 3)); hi = np.empty((n, 3)); c = np.empty((n, 3))
    for i in range(n):
        for k in range(3):
            lo[i, k] = min(P[i, 0, k], P[i, 1, k], P[i, 2, k]); hi[i, k] = max(P[i, 0, k], P[i, 1, k], P[i, 2, k]); c[i, k] = (lo[i, k] + hi[i, k]) / 2
    o = np.arange(n); N = 2 * n; bl = np.empty((N, 3)); bh = np.empty((N, 3)); g = np.full(N, -1); d = np.zeros(N, np.int64); f = np.zeros(N, np.int64)
    pile = [0]; d[0] = 0; f[0] = n; nn = 1
    while pile:
        q = pile.pop(); a, b = d[q], f[q]
        for k in range(3): bl[q, k] = 1e18; bh[q, k] = -1e18
        for i in o[a:b]:
            for k in range(3): bl[q, k] = min(bl[q, k], lo[i, k]); bh[q, k] = max(bh[q, k], hi[i, k])
        if b - a <= 4: continue
        e = bh[q] - bl[q]; k = 0 if e[0] > e[1] and e[0] > e[2] else (1 if e[1] > e[2] else 2)
        s = np.argsort(c[o[a:b], k]); o[a:b] = o[a:b][s]; m = (a + b) // 2
        g[q] = nn; d[nn], f[nn] = a, m; d[nn + 1], f[nn + 1] = m, b; pile.append(nn); pile.append(nn + 1); nn += 2
    return o, bl[:nn], bh[:nn], g[:nn], d[:nn], f[:nn]


@njit(cache=True, parallel=False, fastmath=True)
def _occ(P, o, bl, bh, g, d, f, X, N, D, dmax):
    out = np.zeros(len(X)); pile = np.empty(96, np.int64)
    for i in range(len(X)):
        n = N[i]; s = 1. if n[2] >= 0 else -1.; a = -1 / (s + n[2]); b = n[0] * n[1] * a
        t0, t1, t2 = 1 + s * n[0] * n[0] * a, s * b, -s * n[0]; b0, b1, b2 = b, s + n[1] * n[1] * a, -n[1]; h = 0.
        for r in range(len(D)):
            dx = D[r, 0] * t0 + D[r, 1] * b0 + D[r, 2] * n[0]; dy = D[r, 0] * t1 + D[r, 1] * b1 + D[r, 2] * n[1]; dz = D[r, 0] * t2 + D[r, 1] * b2 + D[r, 2] * n[2]
            ix = 1 / (dx if abs(dx) > 1e-9 else 1e-9); iy = 1 / (dy if abs(dy) > 1e-9 else 1e-9); iz = 1 / (dz if abs(dz) > 1e-9 else 1e-9); x, y, z = X[i]
            sp = 1; pile[0] = 0; best = dmax
            while sp:
                sp -= 1; q = pile[sp]
                a1, a2 = (bl[q, 0] - x) * ix, (bh[q, 0] - x) * ix; b1_, b2_ = (bl[q, 1] - y) * iy, (bh[q, 1] - y) * iy; c1, c2 = (bl[q, 2] - z) * iz, (bh[q, 2] - z) * iz
                tn = max(min(a1, a2), min(b1_, b2_), min(c1, c2)); tf = min(max(a1, a2), max(b1_, b2_), max(c1, c2))
                if tf < 0 or tn > tf or tn > best: continue
                if g[q] >= 0: pile[sp] = g[q]; pile[sp + 1] = g[q] + 1; sp += 2; continue
                for j in range(d[q], f[q]):
                    T = P[o[j]]; e1x, e1y, e1z = T[1, 0] - T[0, 0], T[1, 1] - T[0, 1], T[1, 2] - T[0, 2]; e2x, e2y, e2z = T[2, 0] - T[0, 0], T[2, 1] - T[0, 1], T[2, 2] - T[0, 2]
                    px, py, pz = dy * e2z - dz * e2y, dz * e2x - dx * e2z, dx * e2y - dy * e2x; det = e1x * px + e1y * py + e1z * pz
                    if abs(det) < 1e-12: continue
                    qx, qy, qz = x - T[0, 0], y - T[0, 1], z - T[0, 2]; u = (qx * px + qy * py + qz * pz) / det
                    if u < 0 or u > 1: continue
                    rx, ry, rz = qy * e1z - qz * e1y, qz * e1x - qx * e1z, qx * e1y - qy * e1x; v = (dx * rx + dy * ry + dz * rz) / det
                    if v < 0 or u + v > 1: continue
                    t = (e2x * rx + e2y * ry + e2z * rz) / det
                    if 1e-3 < t < best: best = t
            h += 1 - best / dmax if best < dmax else 0.
        out[i] = h / len(D)
    return out


def occlusion(cibles, normales, monde, n=40, dmax=2.5):
    """occlusion 0..1 aux coins des triangles cibles (n,3,3) ; Embree (pip install embreex) quand il est là, sinon lancer de rayons maison, vingt fois plus lent"""
    if not len(cibles): return np.zeros((0, 3))
    i = np.arange(n) + .5; r = np.sqrt(i / n); t = np.pi * (1 + 5 ** .5) * i; D = np.stack([r * np.cos(t), r * np.sin(t), np.sqrt(1 - r * r)], 1)
    c = cibles.mean(1, keepdims=True); X = (cibles + (c - cibles) * .06 + normales * .012).reshape(-1, 3); N = normales.reshape(-1, 3)
    q = np.round(np.c_[X * 200, N * 20]).astype(np.int64); _, k, inv = np.unique(q @ np.array([73856093, 19349663, 83492791, 7919, 104729, 1299709]), return_index=True, return_inverse=True); inv = inv.reshape(-1); X, N = X[k], N[k]
    try:
        from embreex.rtcore_scene import EmbreeScene; from embreex.mesh_construction import TriangleMesh
    except ImportError: return _occ(monde, *_bvh(monde), X, N, D, dmax)[inv].reshape(-1, 3)
    o = monde.reshape(-1, 3).mean(0); sc = EmbreeScene(); TriangleMesh(sc, (monde - o).astype(np.float32)); X = (X - o).astype(np.float32); s = np.where(N[:, 2] >= 0, 1., -1.); a = -1 / (s + N[:, 2]); b = N[:, 0] * N[:, 1] * a
    T = np.stack([1 + s * N[:, 0] ** 2 * a, s * b, -s * N[:, 0]], 1); B = np.stack([b, s + N[:, 1] ** 2 * a, -N[:, 1]], 1); h = np.zeros(len(X)); md = np.full(len(X), dmax, np.float32)
    for d in D: e = sc.run(X, (T * d[0] + B * d[1] + N * d[2]).astype(np.float32), query='DISTANCE', dists=md); h += np.where((e > 1e-3) & (e < dmax), 1 - e / dmax, 0)
    return (h / n)[inv].reshape(-1, 3)
