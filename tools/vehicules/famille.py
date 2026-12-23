"""La famille moderne : berline, compacte, break et SUV tirés d'une même carrosserie libre (« Generic Electric sedan vector », Antonis_zks, CC-BY 4.0),
déformée en douceur (plaques minces) pour changer de silhouette. Écussons retirés, roues, habitacle, plaques et poignées refaits."""
import numpy as np
from scipy.interpolate import RBFInterpolator
from glb import lire
from maillage import *
from pieces import *
from vehicule import Vehicule, retroviseur
SRC = '/home/claude/raw/eq_vehicules/cand/95f32d0d.glb'; S = .545
# ---- points de contrôle (z, y) -> (z', y') ; un seul point = fixe
FIXES = [(2.6, .5), (2.6, .2), (2.4, .72), (1.77, .87), (1.77, .3), (1.25, .95), (.8, .7), (.8, .3), (.2, .9), (.2, .3), (-.5, .9), (-.5, .3), (-1.04, .3), (-1.04, .75), (-1.4, .75), (-1.9, .3), (-1.9, .6), (-1.86, .78)]
HAYON_C = [((.8, 1.108), (.82, 1.14)), ((.35, 1.259), (.38, 1.325)), ((-.1, 1.297), (-.1, 1.395)), ((-.55, 1.271), (-.82, 1.40)), ((-.72, 1.245), (-1.30, 1.365)), ((-1.0, 1.182), (-1.44, 1.23)), ((-1.36, 1.065), (-1.64, 1.055)), ((-1.6, 1.0), (-1.74, .97)), ((-1.85, .955), (-1.82, .925)), ((-.8, 1.16), (-1.02, 1.23)), ((-1.05, .97), (-1.12, .985)), ((-.55, 1.18), (-.68, 1.27)), ((-.55, .98), (-.57, .99)), ((0, 1.2), (0, 1.285)), ((0, .98), (0, .985)), ((.6, 1.0), (.6, 1.01))]
HAYON_L = [((.8, 1.108), (.82, 1.14)), ((.35, 1.259), (.38, 1.325)), ((-.1, 1.297), (-.1, 1.395)), ((0, 1.224), (0, 1.312)), ((.5, 1.205), (.515, 1.26)), ((-.5, 1.224), (-.62, 1.318)), ((-.8, 1.15), (-1.0, 1.262)), ((-.9, 1.124), (-1.12, 1.225)), ((-1.0, .985), (-1.17, 1.0)), ((-.5, .94), (-.52, .945)), ((0, .92), (0, .925)), ((.6, .905), (.6, .91)), ((-.55, 1.271), (-.72, 1.395)), ((-.85, 1.215), (-1.14, 1.345)), ((-1.1, 1.14), (-1.40, 1.25)), ((-1.36, 1.065), (-1.60, 1.075)), ((-1.6, 1.0), (-1.73, .97)), ((-1.85, .955), (-1.82, .925))]
BREAK_C = [((.8, 1.108), (.81, 1.12)), ((.35, 1.259), (.36, 1.285)), ((-.1, 1.297), (-.1, 1.345)), ((-.55, 1.271), (-.95, 1.35)), ((-.72, 1.245), (-1.52, 1.325)), ((-1.0, 1.182), (-1.64, 1.20)), ((-1.36, 1.065), (-1.79, 1.04)), ((-1.6, 1.0), (-1.86, .965)), ((-1.85, .955), (-1.90, .93)), ((-.8, 1.16), (-1.2, 1.20)), ((-1.05, .97), (-1.25, .985)), ((-.55, 1.18), (-.72, 1.24)), ((-.55, .98), (-.6, .99)), ((0, 1.2), (0, 1.25)), ((0, .98), (0, .985)), ((.6, 1.0), (.6, 1.005))]
BREAK_L = [((.8, 1.108), (.81, 1.12)), ((.35, 1.259), (.36, 1.285)), ((-.1, 1.297), (-.1, 1.345)), ((0, 1.224), (0, 1.272)), ((.5, 1.205), (.51, 1.232)), ((-.5, 1.224), (-.70, 1.272)), ((-.8, 1.15), (-1.18, 1.235)), ((-.9, 1.124), (-1.36, 1.20)), ((-1.0, .985), (-1.42, 1.0)), ((-.5, .94), (-.54, .945)), ((0, .92), (0, .925)), ((.6, .905), (.6, .91)), ((-.55, 1.271), (-.80, 1.345)), ((-.85, 1.215), (-1.34, 1.30)), ((-1.1, 1.14), (-1.60, 1.21)), ((-1.36, 1.065), (-1.76, 1.05)), ((-1.6, 1.0), (-1.85, .965)), ((-1.85, .955), (-1.90, .93))]
class Plaque:
    def __init__(s, paires):
        A = np.array([p[0] for p in paires] + FIXES, float); B = np.array([p[1] for p in paires] + FIXES, float); s.f = RBFInterpolator(A, B-A, kernel='thin_plate_spline', smoothing=1e-4)
    def __call__(s, zy): return np.concatenate([s.f(zy[i:i+20000]) for i in range(0, len(zy), 20000)]) if len(zy) else zy
def _capot(p):
    """Capot plus tendu : retire le gonflé au centre, sans toucher ailes, pare-brise ni calandre."""
    q = p.copy(); t = np.clip((p[:, 2]-1.18)/1.22, 0, 1); q[:, 1] -= .038*np.sin(np.pi*t)**1.5*np.clip(1-(p[:, 0]/.66)**2, 0, 1)**1.5*np.clip((p[:, 1]-.70)/.10, 0, 1); return q
def deforme(forme):
    g = _deforme(forme); return lambda p: g(_capot(p))
def _deforme(forme):
    if forme == 'berline': return lambda p: p*np.array([1.0, 1.0, 1.0])
    c, l = {'break': (BREAK_C, BREAK_L)}.get(forme, (HAYON_C, HAYON_L)); C, L = Plaque(c), Plaque(l); rac = 0.0 if forme == 'break' else .16
    pas = lambda t: (lambda u: u*u*(3-2*u))(np.clip(t, 0, 1))
    def f(p):
        zy = p[:, [2, 1]]; k = pas((np.abs(p[:, 0])-.40)/.16)[:, None]; d = C(zy)*(1-k) + L(zy)*k; d *= pas((p[:, 1]-.62)/.2)[:, None]; q = p.copy(); q[:, 2] += d[:, 0] + rac*pas((.75-p[:, 2])/1.5); q[:, 1] += d[:, 1]; return q
    return f
# contour de la porte avant (z, y) dans la source ; la ligne suit le fond du joint
PORTE = np.array([(1.07, .885), (1.107, .84), (1.125, .80), (1.137, .76), (1.142, .70), (1.143, .5), (1.140, .33), (1.128, .2035), (.147, .2035), (.1465, .35), (.146, .52), (.138, .67), (.122, .78), (.094, .908), (.015, 1.19), (.018, 1.232), (.3, 1.222), (.52, 1.178), (.72, 1.092), (.92, .985), (1.03, .905)])
def dans(poly, z, y):
    r = np.zeros(len(z), bool); n = len(poly)
    for i in range(n):
        (x1, y1), (x2, y2) = poly[i], poly[(i+1) % n]; c = (y1 > y) != (y2 > y); r ^= c & (z < (x2-x1)*(y-y1)/((y2-y1) if y2 != y1 else 1e-9) + x1)
    return r
def can(P, s): return np.stack([P[:, 2], P[:, 1], -P[:, 0]], 1)*s
def _sans_vitre(p, F, L, prof=3):
    """Les entourages de vitres sont pleins (face intérieure et dos de vitre) : enlève ce qui double une vitre, en recoupant finement le bord."""
    p, _, Fa, Fb = decoupe(p, np.zeros_like(p) + [0, 1, 0], F, lambda q: q[:, 2]-1.10); F = np.vstack([Fa, Fb]); V = can(L[35].P, S); R = Rayons(V, L[35].F); kk, l = composantes(p, F); tri = [[], [], []]; ident = np.arange(len(F)); garde_P = [p]; sortie = np.empty((0, 3), np.int64); src = np.empty(0, np.int64); P = p; G = F; L0 = l; orig = np.arange(len(F))
    def couvert(q, fa):
        z = q[:, 2]; cote = np.argmax(np.bincount(l)); d = np.where((L0[fa] == cote)[:, None], np.stack([np.sign(q[:, 0])*.95, np.full(len(q), .30), 0*z], 1), np.where((z > .2)[:, None], np.array([[0, .84, .54]]), np.array([[0, .93, -.36]]))); d = d/np.linalg.norm(d, axis=1)[:, None]
        a = R.cache(q - d*.004, d, .035); b = R.cache(q + d*.004, -d, .03); return (a | b) & (z < 1.10)
    for n in range(prof+1):
        c = np.stack([couvert(P[G[:, i]]*.94 + P[G].mean(1)*.06, orig) for i in range(3)] + [couvert(P[G].mean(1), orig)], 1); tout = c.all(1); rien = ~c.any(1); mix = ~tout & ~rien
        if n == prof: k = rien | (mix & ~c[:, 3]); sortie = np.vstack([sortie, G[k]]); src = np.r_[src, orig[k]]; break
        sortie = np.vstack([sortie, G[rien]]); src = np.r_[src, orig[rien]]; M = G[mix]; o = orig[mix]; m = len(P); ab = (P[M[:, 0]]+P[M[:, 1]])/2; bc = (P[M[:, 1]]+P[M[:, 2]])/2; ca_ = (P[M[:, 2]]+P[M[:, 0]])/2; q = len(M); P = np.vstack([P, ab, bc, ca_]); i, j, k2 = m+np.arange(q), m+q+np.arange(q), m+2*q+np.arange(q); G = np.concatenate([np.stack([M[:, 0], i, k2], 1), np.stack([i, M[:, 1], j], 1), np.stack([k2, j, M[:, 2]], 1), np.stack([i, j, k2], 1)]); orig = np.tile(o, 4)
    B = can(L[30].P, S); n1, n2 = len(P), len(P)+len(V); vu = visibles(P, sortie, Rayons(np.vstack([P, V, B]), np.vstack([sortie, L[35].F+n1, L[30].F+n2])), 260, eps=.003, haut=.05, deux=True)
    from scipy.spatial import cKDTree
    vu |= dilate(P, sortie, vu, 3) & (P[sortie].mean(1)[:, 2] > 1.10); vu &= (cKDTree(V).query(P[sortie].mean(1))[0] < .15) | (P[sortie].mean(1)[:, 2] > 1.10); sortie, src = sortie[vu], src[vu]; bord = L0[src] == np.argmax(np.bincount(l))
    # miettes : morceaux isolés de moins de 100 cm² laissés par la découpe ; plan de ceinture retiré net
    ce = P[sortie].mean(1); loin = (np.abs(ce[:, 0]) < .45) & (ce[:, 1] < .95) & (ce[:, 2] < .97) & (ce[:, 2] > -1.0); sortie, bord = sortie[~loin], bord[~loin]; A = sortie[~bord]
    P, _, _, A = decoupe(P, np.zeros_like(P) + [0, 1, 0], A, lambda p: np.maximum.reduce([np.abs(p[:, 0])-.50, p[:, 1]-.97, p[:, 2]-1.02, -1.0-p[:, 2]])); sortie = np.vstack([A, sortie[bord]]); bord = np.r_[np.zeros(len(A), bool), np.ones(bord.sum(), bool)]
    nk, q = composantes(P, sortie); ai = np.linalg.norm(np.cross(P[sortie[:, 1]]-P[sortie[:, 0]], P[sortie[:, 2]]-P[sortie[:, 0]]), axis=1)/2; ok = (np.bincount(q, ai, nk) > .0100)[q]; return P, sortie[ok], bord[ok]
def fabrique(nom, forme, ech, roue, H, options=None):
    """ech : échelle finale (x, y, z) après déformation ; roue : dict(R, Rj, W, style) ; H : habitacle en mètres dans le repère final."""
    o = options or {}; L, _, _ = lire(SRC); D = deforme(forme); ech = np.array(ech, float); rel = o.get('releve', 0.0)
    T0 = lambda p: D(p)*ech + np.array([0, rel, 0]); av, ar = T0(np.array([[0, .345, 1.774], [0, .345, -1.038]])); ext = [T0(can(L[30].P, S))]; zc = (ext[0][:, 2].max() + ext[0][:, 2].min())/2; T = lambda p: T0(p) - np.array([0, 0, zc]); av, ar = av[2]-zc, ar[2]-zc
    V = Vehicule(nom); roue = dict(roue); voie = roue.pop('voie', .775*ech[0]); V.roues_en(voie, av, ar, **roue)
    P0 = can(L[30].P, S)
    for i, m in enumerate(L, 1):
        if i <= 20 or i in (44, 45): continue
        p0 = can(m.P, S); mF = m.F
        if i == 33: p0, mF, cote3 = _sans_vitre(p0, mF, L)
        p = T(p0); P, N, F, src = normales(p, mF, angle=34); q = p0[src]; c = q[F].mean(1); g = np.where(c[:, 0] > 0, 'g', 'd'); mat = None; feu = 'rien'
        porte = dans(PORTE, c[:, 2], c[:, 1]) & (np.abs(c[:, 0]) > .42)
        if i == 31:  # tôle
            bas = o.get('protections'); teinte = np.full(len(F), 'peinture', dtype='<U16')
            if bas: teinte[(c[:, 1] < bas) & ((np.abs(c[:, 0]) > .5) | (np.abs(c[:, 2]-.36) > 1.9))] = 'plastique'
            if o.get('toit_noir'): teinte[(c[:, 1] > 1.10) & (np.abs(c[:, 0]) < .62) & (c[:, 2] < .75)] = 'laque'
            fn = np.cross(q[F[:, 1]]-q[F[:, 0]], q[F[:, 2]]-q[F[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]; xr = np.interp(c[:, 1], [.80, .824, .848, .872, .884, .896, .908], [.819, .803, .786, .767, .755, .742, .730]); ote = (c[:, 2] > .77) & (c[:, 2] < 1.0) & (c[:, 1] > .84) & (np.abs(c[:, 0]) > xr + .007); po = porte & (c[:, 1] < .908) & ~ote
            for cote in 'gd': k = po & (g == cote); V.porte('av'+cote).o.ajoute(P, F[k], teinte[k], N=N)
            k = ~po & ~ote; V.caisse.ajoute(P, F[k], teinte[k], N=N)
        elif i == 33:  # entourages de vitres
            po = porte & cote3
            for cote in 'gd': k = po & (g == cote); V.porte('av'+cote).o.ajoute(P, F[k], o.get('entourage', 'laque'), N=N)
            k = ~po; V.caisse.ajoute(P, F[k], o.get('entourage', 'laque'), N=N)
        elif i == 36:  # vitres
            po = porte & (c[:, 2] > .02) & (np.abs(c[:, 0]) > .58)
            for cote in 'gd': k = po & (g == cote); V.porte('av'+cote).v.ajoute(P, F[k], 'verre', N=N)
            arr = (~po) & (c[:, 2] < .1); V.vitres.ajoute(P, F[arr], o.get('vitres_ar', 'verre_teinte'), N=N); k = ~po & ~arr; V.vitres.ajoute(P, F[k], 'verre', N=N)
        elif i == 38: V.vitres.ajoute(P, F, 'verre_clair', N=N)
        elif i == 40: V.vitres.ajoute(P, F, 'verre_rouge', 'arriere', N=N)
        else:
            mat, feu = {21: ('optique_noire', 'rien'), 22: ('led', 'croisement'), 23: ('optique_noire', 'rien'), 24: ('led', 'jour'), 25: ('rouge', 'arriere'), 26: ('orange', None), 27: ('satin', 'rien'), 28: ('noir', 'rien'), 29: ('plastique', 'rien'), 30: ('plastique', 'rien'), 32: ('plastique', 'rien'), 34: ('plastique', 'rien'), 35: ('laque', 'rien'), 37: (o.get('fond_optique', 'optique'), 'rien'), 39: ('optique_noire' if o.get('feux_fumes') else 'optique', 'rien'), 41: ('laque', 'rien'), 42: ('plastique', 'rien'), 43: (o.get('jonc_ar', 'laque'), 'rien'), 46: ('laque', 'rien'), 47: ('laque', 'rien')}[i]
            if feu is None:
                for cote in 'gd': k = g == cote; V.caisse.ajoute(P, F[k], mat, 'clign_'+cote, N=N)
            else: V.caisse.ajoute(P, F, mat, feu, N=N)
    # clignotants avant : fine lame ambre sous la barre de jour ; feux de recul ; troisième feu stop
    for s, f in ((1, 'clign_g'), (-1, 'clign_d')):
        a = T(np.array([[s*.50, .592, 2.262], [s*.66, .640, 2.170]])); V.caisse.ajoute(*tube(a, .0055, 6), 'orange', f)
    # plaques
    Rq = Rayons(np.vstack([T(P0)] + [T(can(L[k].P, S)) for k in (31, 33, 34)]), np.vstack([L[30].F] + [L[k].F + n0 for k, n0 in zip((31, 33, 34), np.cumsum([len(P0), len(L[31].P), len(L[33].P)]))]))
    for i, sens in ((44, 1), (45, -1)):
        p = T(can(L[i-1].P, S)); c = (p.min(0)+p.max(0))/2; V.plaque(c + np.array([0, o.get('dy_plaque', 0) if sens > 0 else 0, .012*sens]), sens, cale=Rq)
    # poignées affleurantes
    R = Rayons(T(P0), L[30].F)
    for z0, y0, pt in ((.255, .717, 'av'), (-.675, .806, None)):
        for s in (1, -1):
            z, y = T(np.array([[0, y0, z0]]))[0, [2, 1]]; r = R.sc.run(np.array([[s*1.5, y, z-.06], [s*1.5, y, z+.06], [s*1.5, y+.03, z], [s*1.5, y-.02, z]], np.float32), np.tile([-s, 0., 0], (4, 1)).astype(np.float32), query='DISTANCE'); x = 1.5 - r; dz = np.arctan2((x[1]-x[0])*s, .12); dy = np.arctan2((x[2]-x[3]), .05)
            P, F = boite(0, 0, 0, .024, .034, .200, .010, 3, 1); P = tourne(tourne(P, 'y', np.degrees(dz)), 'z', -np.degrees(dy)*s*1.0); P2, F2 = boite(0, 0, 0, .008, .042, .206, .0028, 2, 1); P2 = tourne(tourne(P2, 'y', np.degrees(dz)), 'z', -np.degrees(dy)*s); c = np.array([s*(x[:2].mean()), y, z]); L_ = V.porte('av'+('g' if s > 0 else 'd')).o if pt else V.caisse; L_.ajoute(P + c + [s*.007, 0, 0], F, 'peinture' if not o.get('poignee') else o['poignee']); L_.ajoute(P2 + c + [s*.0005, 0, 0], F2, 'noir')
    for s, cote in ((1, 'g'), (-1, 'd')): a = T(np.array([[s*.752, .880, .925]]))[0]; k = o.get('retro', 1.0); M = np.diag([k, k, k, 1.]); M[:3, 3] = a; V.porte('av'+cote).o.verse(retroviseur(s, bas=o.get('retro_bas', 'laque')), M)
    # fond noir derrière les calandres, soubassement
    for z, w, y0, y1 in ((2.28, .52, .24, .66), (-1.62, .60, .20, .5)):
        a = T(np.array([[0, y0, z], [0, y1, z]])); P = np.array([[-w, a[0, 1], a[0, 2]], [w, a[0, 1], a[0, 2]], [w, a[1, 1], a[1, 2]], [-w, a[1, 1], a[1, 2]]]); V.caisse.ajoute(P, [(0, 1, 2), (0, 2, 3)], 'noir'); V.caisse.ajoute(P, [(0, 2, 1), (0, 3, 2)], 'noir')
    V.soubassement(T(np.array([[0, .185, 2.35]]))[0], T(np.array([[0, .2, -1.70]]))[0], .60)
    V.portes_z = tuple(T(np.array([[0, .4, .15], [0, .4, 1.13]]))[:, 2]); pv = T(np.array([[.80, .5, 1.11]]))[0]; V.portes['avg'].pivot = [round(float(q), 3) for q in pv]; V.portes['avd'].pivot = [round(float(-pv[0]), 3), round(float(pv[1]), 3), round(float(pv[2]), 3)]
    tz = H['hanche'][2] - .05; ty = .6 + float(R.sc.run(np.array([[0, .6, tz]], np.float32), np.array([[0, 1, 0]], np.float32), query='DISTANCE')[0]); V.meta['toit'] = [0, round(ty, 3), round(tz, 3)]
    V.termine(H, R_tole=(T(P0), L[30].F)); return V
