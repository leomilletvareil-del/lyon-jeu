"""Générateur d'habitacle : planche de bord, volant, sièges, garnitures de portes et de pavillon calées sur la carrosserie par lancer de rayons, passages de roue, soubassement."""
import numpy as np
from maillage import *
from pieces import Lot
def grille(X, inverse=False):
    """Surface à partir d'une grille (a, b, 3) ; les cases invalides (nan) sont sautées."""
    a, b = X.shape[:2]; P = X.reshape(-1, 3); F = []
    for i in range(a-1):
        for j in range(b-1):
            q = (i*b+j, i*b+j+1, (i+1)*b+j+1, (i+1)*b+j)
            if np.isnan(P[list(q)]).any(): continue
            F += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
    P = np.nan_to_num(P); F = np.array(F).reshape(-1, 3); return P, F[:, ::-1] if inverse else F
def quad(c, u, v, uv=None):
    """Quadrilatère centré en c, demi-axes u (droite) et v (haut) ; normale u×v."""
    c, u, v = map(lambda q: np.array(q, float), (c, u, v)); P = np.array([c-u-v, c+u-v, c+u+v, c-u+v]); return P, np.array([(0, 1, 2), (0, 2, 3)]), None if uv is None else np.array([(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])], float)
# cases de l'atlas dessiné au lancement (u0, v0, u1, v1), v vers le haut
ATLAS = dict(blanc=(.001, .001, .002, .002), compteur=(0, .75, .5, 1), ecran=(.5, .75, 1, 1))
def siege(sport=True, detail=3, mat='tissu', mat2='cuir'):
    """Siège, point de hanche à l'origine, dossier incliné vers -z."""
    L = Lot(); d = 7 if detail == 3 else 3; r = 3 if detail == 3 else 2
    P, F = boite(0, -.075, .13, .50, .13, .50, .05, r, d); Q = P.copy(); hx = np.abs(P[:, 0])/.25; Q[:, 1] += np.where(P[:, 1] > -.075, .045*np.clip((hx-.55)/.35, 0, 1)**2 - .012*np.cos(np.clip(P[:, 0]/.15, -1, 1)*np.pi/2), 0) + .05*np.clip((P[:, 2]-.05)/.33, 0, 1)**2; L.ajoute(Q, F, np.where(hx[F].mean(1) > .60, mat2, mat), angle=60)
    P, F = boite(0, .28, 0, .48, .62, .12, .05, r, d); Q = P.copy(); hx = np.abs(P[:, 0])/.24; t = np.clip(P[:, 1]/.6, 0, 1); Q[:, 0] *= 1 - .20*t**3 + (.04*np.sin(np.pi*np.clip(t*1.3, 0, 1)) if sport else 0); Q[:, 2] += np.where(P[:, 2] > 0, .055*np.clip((hx-.5)/.4, 0, 1)**2*np.clip(1.25-t, 0, 1) - .012*np.cos(np.clip(P[:, 0]/.14, -1, 1)*np.pi/2), 0) + .018*np.sin(t*np.pi*1.2)
    m = np.where(hx[F].mean(1) > .58, mat2, mat); Q[:, 1] += .02; a = np.radians(-22); c, s = np.cos(a), np.sin(a); R = Q.copy(); R[:, 1] = Q[:, 1]*c + Q[:, 2]*s; R[:, 2] = Q[:, 2]*c + Q[:, 1]*s; R[:, 2] -= .10; L.ajoute(R, F, m, angle=60)
    top = np.array([0, .66*c, .66*s - .10]); P, F = boite(0, .105, .012, .27, .17, .10, .045, r, 2); P = tourne(P, 'x', -20+0); L.ajoute(P + top, F, mat2, angle=60)
    for x in (-.06, .06): P, F = tube([top + [x, -.04, .01], top + [x, .06, -.012]], .006, 6); L.ajoute(P, F, 'satin')
    P, F = boite(0, -.19, .12, .44, .10, .42, .02, 1, 1); L.ajoute(P, F, 'plastique'); return L
def banquette(larg, detail=3, mat='tissu', mat2='cuir'):
    L = Lot(); d = 6 if detail == 3 else 2; r = 3 if detail == 3 else 1
    for x, w in ((-larg*.30, larg*.40), (larg*.30, larg*.40), (0, larg*.19)):
        P, F = boite(x, -.06, .12, w, .15, .48, .04, r, d); L.ajoute(P, F, mat, angle=60); P, F = boite(x, .26, 0, w, .58, .13, .045, r, d); P = tourne(P, 'x', 0); a = np.radians(-24); Q = P.copy(); Q[:, 1] = P[:, 1]*np.cos(a) + P[:, 2]*np.sin(a); Q[:, 2] = P[:, 2]*np.cos(a) + P[:, 1]*np.sin(a) - .10; L.ajoute(Q, F, mat, angle=60)
        P, F = boite(x, .60, -.36, min(w, .26), .13, .09, .04, r, 1); L.ajoute(P, F, mat2, angle=60)
    return L
def volant(detail=3, sport=True):
    """Volant, axe +z vers le conducteur (à retourner ensuite), centre à l'origine, rayon 0,18."""
    L = Lot(); n = 40 if detail == 3 else 14; a = 2*np.pi*np.arange(n)/n; R = .181; c = np.stack([R*np.sin(a), np.maximum(R*np.cos(a), -.150 if sport else -1), 0*a], 1); P, F = tube(c, .0155, 10 if detail == 3 else 5, True); L.ajoute(P, F, 'cuir', angle=60)
    P, F = boite(0, -.005, -.012, .135, .115, .045, .028, 3 if detail == 3 else 1, 3); L.ajoute(P, F, 'plastique', angle=50)
    for s in (-1, 1): P, F = boite(s*.108, .012, -.010, .125, .036, .016, .007, 2, 1); L.ajoute(P, F, 'plastique'); P, F = boite(s*.108, .012, -.0035, .075, .020, .010, .004, 1, 1); L.ajoute(P, F, 'satin')
    P, F = boite(0, -.098, -.012, .045, .11, .014, .006, 2, 1); L.ajoute(P, F, 'satin')
    if detail == 3:
        for s in (-1, 1): P, F = boite(s*.10, .034, -.030, .10, .055, .006, .003, 1, 1); L.ajoute(P, F, 'laque')
    P, F = revolution([(-.16, .038), (-.03, .042), (-.03, .001)], 16); L.ajoute(np.stack([P[:, 1], P[:, 2], P[:, 0]], 1), F, 'plastique'); return L
def planche(H, detail=3):
    """Planche de bord. H : zp (face vers les sièges), yt (dessus), demi (demi-largeur), z_pb (bas du pare-brise), xc (côté conducteur, + à gauche)."""
    L = Lot(); zp, yt, w, zb, xc = H['zp'], H['yt'], H['demi'], H['z_pb'], H['xc']; n = 25 if detail == 3 else 9; X = []
    for x in np.linspace(-w, w, n):
        u = x/w; b = .05*abs(u)**4; h = 0.0  # casquette d'instruments
        p = [(zb, yt-.03-.02*u*u), (zb-.10, yt-.012), (zp+.20, yt+.004), (zp+.10, yt+.006+h*.9), (zp+.035, yt+h), (zp+.012, yt-.016+h), (zp+.022, yt-.040+h*.6), (zp+.034, yt-.075), (zp+.030, yt-.105), (zp+.006, yt-.130), (zp+.010, yt-.165), (zp+.050, yt-.185), (zp+.075, yt-.30), (zp+.12, yt-.40), (zp+.22, yt-.44)]
        c = lisse_courbe(np.array(p), 3 if detail == 3 else 1); X.append(np.stack([x*(1-.12*np.clip((c[:, 0]-zp-.06)/max(zb-zp-.06, .1), 0, 1)), c[:, 1], c[:, 0]-b*1.0], 1))
    P, F = grille(np.array(X)); yc = P[F].mean(1)[:, 1]; fz = P[F].mean(1)[:, 2]; m = np.where((yc < yt-.045) & (yc > yt-.098), 'laque' if H.get('chic', True) else 'plastique_clair', 'plastique'); L.ajoute(P, F, m, angle=50)
    P, F = tube([(-w+.02, yt-.110, zp+.022-.045), (-w*.6, yt-.110, zp+.024), (0, yt-.110, zp+.025), (w*.6, yt-.110, zp+.024), (w-.02, yt-.110, zp+.022-.045)], .0035, 6); L.ajoute(P, F, 'satin')
    # combiné d'instruments
    U = ATLAS; P, F = boite(xc, yt-.028, zp+.040, .335, .120, .125, .024, 3, 1); L.ajoute(P, F, 'plastique', angle=50); P, F, uv = quad((xc, yt-.034, zp-.0232), (-.138, 0, 0), (0, .046, .004), U['compteur']); L.ajoute(P, F, 'ecran', 'compteur', uv=uv)
    P, F = boite(xc, yt+.030, zp+.010, .345, .014, .135, .006, 2, 1); L.ajoute(P, F, 'plastique')
    # écran central
    P, F = boite(0, yt+.030, zp+.018, .268, .158, .018, .008, 3, 1); P2 = P.copy(); P2[:, 2] += (P[:, 1]-yt)*.18; L.ajoute(P2, F, 'laque'); P, F, uv = quad((0, yt+.030, zp+.0080+.0054), (-.124, 0, 0), (0, .069, .0124), U['ecran']); L.ajoute(P, F, 'ecran', 'ecran', uv=uv)
    # aérateurs et commandes
    for x in (-w+.13, -.10, .10, w-.13):
        P, F = boite(x, yt-.071, zp+.030-(.03 if abs(x) > .3 else 0), .125, .040, .02, .006, 2, 1); L.ajoute(P, F, 'noir')
        if detail == 3:
            for k in range(3): P, F = boite(x, yt-.083+.012*k, zp+.021-(.03 if abs(x) > .3 else 0), .118, .0028, .010, .001, 0, 1) if 0 else boite(x, yt-.083+.012*k, zp+.021-(.03 if abs(x) > .3 else 0), .118, .003, .010, .0014, 1, 1); L.ajoute(P, F, 'satin')
    P, F = boite(0, yt-.150, zp+.004, .25, .032, .02, .006, 2, 1); L.ajoute(P, F, 'laque')
    if detail == 3:
        for x in (-.095, 0, .095): P, F = revolution([(-.012, .016), (.010, .0155), (.012, .013), (.012, .0005)], 18); P = np.stack([P[:, 1], P[:, 2], -P[:, 0]], 1); L.ajoute(P + [x, yt-.150, zp-.004], F, 'satin', angle=30, inverse=False)
    # console centrale
    S = []; ys = H['sol']; 
    for z, h, l in ((zp+.10, yt-.17, .24), (zp-.02, yt-.27, .22), (zp-.18, yt-.36, .20), (zp-.40, yt-.37, .19), (zp-.62, yt-.33, .19), (zp-.86, yt-.33, .18)): s = section_ronde(l, h-ys, .03, 3); S.append(np.stack([s[:, 0], s[:, 1] + (h+ys)/2, np.full(len(s), z)], 1))
    P, F = loft(S); L.ajoute(P, F, 'plastique', angle=50, inverse=True); P, F = boite(0, yt-.325, zp-.74, .17, .045, .30, .02, 2, 2); L.ajoute(P, F, 'cuir', angle=60)
    P, F = boite(0, yt-.345, zp-.28, .15, .012, .26, .005, 1, 1); L.ajoute(P, F, 'laque')
    P, F = tube([(0, yt-.35, zp-.20), (0, yt-.27, zp-.215)], [.008, .007], 8); L.ajoute(P, F, 'satin'); P, F = boite(0, yt-.255, zp-.218, .042, .062, .042, .018, 3, 1); L.ajoute(P, F, 'cuir', angle=60); return L
def _porte(H, L, P, F, m, s, R, yb, sol):
    """Sépare la garniture de chaque porte (elle s'ouvre avec elle) et ferme la tranche entre tôle et garniture. H['portes_z'] : { 'porte_av': (z arrière, z avant), 'porte_ar': … }"""
    D = H.setdefault('_panneaux', {}); z = P[F].mean(1)[:, 2]; reste = np.ones(len(F), bool)
    for nom, (a, b) in H['portes_z'].items():
        k = nom + ('g' if s > 0 else 'd'); D[k] = Lot(); q = (z > a) & (z < b); reste &= ~q
        if not q.any(): continue
        D[k].ajoute(P, F[q], m[q], angle=55); RP = Rayons(P, F[q]); n = 14; Y = np.linspace(sol-.02, yb(a)-.01, n)
        def bord(o):
            d = np.tile([s, 0., 0], (len(o), 1)).astype('f4'); o = o.astype('f4'); t = R.sc.run(o, d, query='DISTANCE'); g = RP.sc.run(o, d, query='DISTANCE'); t = np.where(t < 1.3, t, np.nan); g = np.where(g < 1.3, g, np.nan); g = np.fmin(g, t-.03); i = np.arange(len(o)); ok = np.isfinite(t) & np.isfinite(g); t = np.interp(i, i[ok], t[ok]) if ok.any() else np.nan_to_num(t, nan=.8); g = np.interp(i, i[ok], g[ok]) if ok.any() else np.nan_to_num(g, nan=.75); return o + d*(t-.004)[:, None], o + d*(g)[:, None]
        for pts in (np.stack([np.zeros(n), Y, np.full(n, a+.012)], 1), np.stack([np.zeros(n), np.full(n, sol+.005), np.linspace(a+.012, b-.02, n)], 1), np.stack([np.zeros(n), Y, np.full(n, b-.02)], 1)):
            u, v = bord(pts); G, H2 = grille(np.stack([u, v], 1)); D[k].ajoute(G, H2, 'peinture', angle=60)
    L.ajoute(P, F[reste], m[reste], angle=55)
def garnitures(H, R, detail=3):
    """Panneaux de portes, pavillon, plancher, plage arrière : calés sur la tôle par rayons."""
    L = Lot(); z0, z1, sol = H['z_ar'], H['zp']+.10, H['sol']; yb = H['ceinture'] if callable(H['ceinture']) else (lambda z: H['ceinture']); nz = 33 if detail == 3 else 9; ny = 14 if detail == 3 else 5
    for s in (1, -1):
        Z = np.linspace(z0, z1, nz); T = np.linspace(0, 1, ny); X = np.full((nz, ny, 3), np.nan)
        for i, z in enumerate(Z):
            hb = yb(z) if callable(yb) else yb; Y = sol + (hb-sol)*T; o = np.stack([np.full(ny, s*.05), Y, np.full(ny, z)], 1); d = np.tile([s, 0., 0], (ny, 1)); dd = np.full(ny, 1e30, np.float32); r = R.sc.run(o.astype(np.float32), d.astype(np.float32), query='DISTANCE'); x = np.where(r < 1.2, r + .05, np.nan)
            x = np.minimum(x, np.nanmin(x[ny//2:]) + .06) if np.isfinite(x[ny//2:]).any() else x; bras = .055*np.exp(-((Y-(hb-.23))/.045)**2)*(1 if H['zp']-.85 < z < H['zp']-.12 else 0); X[i, :, 0] = s*(x - .062 - bras); X[i, :, 1] = Y; X[i, :, 2] = z
        for j in range(ny):  # bouche les trous
            c = X[:, j, 0]; k = np.isfinite(c)
            if k.any(): X[:, j, 0] = np.interp(Z, Z[k], c[k])
        lis = X[:, :, 0].copy(); lis[1:-1] = (X[:-2, :, 0] + 2*X[1:-1, :, 0] + X[2:, :, 0])/4; X[:, :, 0] = lis
        # rebord vers la vitre
        B = X[:, -1:].copy(); B[:, :, 0] += s*.05; B[:, :, 1] += .004; X = np.concatenate([X, B], 1); X[:, :, 1] = np.where(np.isnan(X[:, :, 0]), 0, X[:, :, 1]); P, F = grille(X, inverse=(s > 0)); y = P[F].mean(1)[:, 1]; hb = np.array([yb(z) if callable(yb) else yb for z in P[F].mean(1)[:, 2]]); L.ajoute(P, F, np.where((y > hb-.21) & (y < hb-.07), H.get('garni', 'cuir'), 'plastique'), angle=55) if not H.get('portes_z') else _porte(H, L, P, F, np.where((y > hb-.21) & (y < hb-.07), H.get('garni', 'cuir'), 'plastique'), s, R, yb, sol)
        if detail == 3:
            for zc in (H['zp']-.42,): xx = np.interp(zc, Z, X[:, ny*2//3, 0]); P, F = tube([(xx-s*.012, yb(zc)-.11, zc-.05), (xx-s*.028, yb(zc)-.11, zc-.03), (xx-s*.028, yb(zc)-.11, zc+.03), (xx-s*.012, yb(zc)-.11, zc+.05)], .006, 6); (H['_panneaux'].get('porte_av'+('g' if s > 0 else 'd'), L) if H.get('portes_z') else L).ajoute(P, F, 'satin')
    # pavillon
    if H.get('z_toit'):
        nx = 13 if detail == 3 else 5; Z = np.linspace(H['z_toit'][0], H['z_toit'][1], nz); X = np.full((nz, nx, 3), np.nan); xs = np.linspace(-H['l_toit'], H['l_toit'], nx)
        for i, z in enumerate(Z): o = np.stack([xs, np.full(nx, H['ref_toit']), np.full(nx, z)], 1); r = R.sc.run(o.astype(np.float32), np.tile([0., 1, 0], (nx, 1)).astype(np.float32), query='DISTANCE'); y = np.where(r < 1.2, r + H['ref_toit'], np.nan); X[i] = np.stack([xs, y - .028, np.full(nx, z)], 1)
        P, F = grille(X, inverse=True); L.ajoute(P, F, 'ciel', angle=60)
    # plancher
    w = H['demi']-.02; P, F = quad((0, sol, (z0+z1+.35)/2), (w, 0, 0), (0, 0, -(z1+.35-z0)/2))[:2]; L.ajoute(P, F, 'moquette')
    if H.get('plage'): a, b, y = H['plage']; P, F = boite(0, y, (a+b)/2, 2*w-.06, .02, abs(b-a), .008, 1, 2); L.ajoute(P, F, 'moquette')
    if H.get('dos_ar'): z, y = H['dos_ar']; P, F = quad((0, (sol+y)/2, z), (w, 0, 0), (0, (y-sol)/2, 0))[:2]; L.ajoute(P, F, 'moquette'); L.ajoute(P, F, 'moquette', inverse=True)
    # rétroviseur intérieur
    if H.get('retro'): x, y, z = H['retro']; P, F = boite(x, y, z, .23, .062, .026, .012, 3, 1); L.ajoute(P, F, 'plastique'); P, F = quad((x, y, z-.0135), (-.105, 0, 0), (0, .024, 0))[:2]; L.ajoute(P, F, 'miroir'); P, F = tube([(x, y+.02, z), (x, y+.075, z+.05)], .008, 6); L.ajoute(P, F, 'plastique')
    return L
def habitacle(H, R, detail=3):
    """Habitacle complet sans volant. H['hanche'] = (x, y, z) du conducteur."""
    L = Lot(); hx, hy, hz = H['hanche']; M = lambda x, y, z: np.array([[1., 0, 0, x], [0, 1, 0, y], [0, 0, 1, z], [0, 0, 0, 1]])
    s = siege(H.get('sport', True), detail, H.get('assise', 'tissu'), H.get('garni', 'cuir'))
    for x in (hx, -hx): L.verse(s, M(x, hy, hz))
    if H.get('banquette'): z, y = H['banquette']; L.verse(banquette(H['demi']*2-.22, detail, H.get('assise', 'tissu'), H.get('garni', 'cuir')), M(0, y, z))
    L.verse(planche(H, detail)); L.verse(garnitures(H, R, detail)); return L
def passages(roues, R, larg, detail=3, x_int=.42):
    """Passages de roue : demi-cylindres sombres ouverts vers l'extérieur."""
    L = Lot(); n = 22 if detail == 3 else 9
    for x, y, z in roues:
        s = 1 if x > 0 else -1; rr = R + .055; A = np.linspace(-.25, np.pi+.25, n); e = abs(x)+larg*.42; a = np.stack([np.full(n, s*x_int), y+rr*np.sin(A), z+rr*np.cos(A)], 1); b = a.copy(); b[:, 0] = s*e; c = np.array([[s*x_int, y, z]]); X = np.stack([b, a], 1); P, F = grille(X, inverse=(s > 0)); L.ajoute(P, F, 'dessous', angle=70)
        P = np.vstack([a, c]); F = np.array([(i, i+1, n) for i in range(n-1)]); L.ajoute(P, F if s < 0 else F[:, ::-1], 'dessous')
    return L
