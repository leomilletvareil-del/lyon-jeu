"""Assemblage d'un véhicule : morceaux (sommets, triangles, matière) et leurs attributs pour le jeu.
Attributs écrits par sommet : _TEINTE (couleur en racine carrée, alpha = part de peinture ou opacité d'une vitre), _PBR (rugosité, métal, vernis, lumière ambiante),
_CANAL (feu, roue + 16 si elle ne tourne pas, pièce, option). Pièce : ce qui s'ouvre, bat ou s'arrache (PIECES). Option : accessoire facultatif (OPTIONS) ; pour une vitre, son numéro (VITRES)."""
import numpy as np
from maillage import normales, soude
# nom : (r, v, b linéaires), rugosité, métal, vernis, peinture
MAT = dict(
    toile=((1, 1, 1), .72, 0, 0, 1), toile2=((1, 1, 1), .72, 0, 0, 1),
    rouge_laque=((.46, .010, .014), .42, 0, 1, 0),
    peinture=((1, 1, 1), .42, 0, 1, 1), laque=((.006, .006, .007), .12, 0, 1, 0), plastique=((.034, .034, .036), .50, 0, 0, 0), plastique_clair=((.10, .10, .105), .5, 0, 0, 0), noir=((.006, .006, .006), .95, 0, 0, 0),
    pneu=((.014, .014, .015), .88, 0, 0, 0), chrome=((.72, .73, .75), .1, 1, 0, 0), satin=((.42, .43, .45), .32, 1, 0, 0), alu=((.50, .51, .53), .27, 1, .6, 0), alu_noir=((.018, .018, .02), .3, .2, .8, 0), acier=((.22, .22, .23), .45, .9, 0, 0), disque=((.33, .32, .31), .33, 1, 0, 0),
    etrier=((.35, .012, .012), .35, 0, .7, 0), dessous=((.012, .012, .012), .9, 0, 0, 0), tissu=((.034, .036, .042), .95, 0, 0, 0), cuir=((.030, .030, .031), .5, 0, 0, 0), cuir_beige=((.22, .17, .12), .55, 0, 0, 0), ciel=((.30, .30, .29), .95, 0, 0, 0), moquette=((.022, .022, .024), 1, 0, 0, 0), ecran=((.004, .004, .005), .08, 0, 0, 0),
    optique=((.62, .63, .65), .12, 1, 0, 0), optique_noire=((.012, .012, .014), .25, 0, 0, 0), led=((.80, .82, .85), .3, 0, 0, 0), rouge=((.30, .006, .006), .12, 0, .8, 0), orange=((.55, .16, .01), .15, 0, .6, 0), blanc=((.62, .62, .62), .3, 0, .4, 0), plaque=((.75, .75, .74), .35, 0, .3, 0), miroir=((.75, .77, .80), .03, 1, 0, 0), bois=((.10, .05, .025), .5, 0, .3, 0),
    verre=((.012, .016, .016), .03, 0, 0, 0), verre_teinte=((.004, .005, .005), .03, 0, 0, 0), verre_clair=((.05, .05, .05), .03, 0, 0, 0), verre_depoli=((.55, .57, .58), .35, 0, 0, 0), verre_flou=((.02, .02, .022), .9, 0, 0, 0), verre_rouge=((.28, .004, .004), .06, 0, 0, 0))
ALPHA = dict(verre=.26, verre_depoli=.90, verre_flou=.10, verre_teinte=.54, verre_clair=.07, verre_rouge=.62)
FEU = dict(rien=0, croisement=1, jour=2, arriere=3, stop=4, clign_g=5, clign_d=6, recul=7, ecran=8, girouette=9, gyro_a=10, gyro_b=11, taxi=12, plafond=13, route=14, plaque_n=15, decor=16, compteur=17, calandre=18, gyro_orange=19, neon=20, fanal=21)
PIECES = ['caisse', 'capot', 'coffre', 'porte_avg', 'porte_avd', 'porte_arg', 'porte_ard', 'pc_av', 'pc_ar', 'retro_g', 'retro_d', 'volant', 'aileron', 'mobile1', 'mobile2', 'mobile3', 'battant_g', 'battant_d', 'mobile4', 'mobile5']
VITRES = {n: i+1 for i, n in enumerate(['pare_brise', 'lunette', 'avg', 'avd', 'arg', 'ard', 'cg', 'cd', 'opt_avg', 'opt_avd', 'opt_arg', 'opt_ard', 'toit', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11'])}
OPTIONS = dict(rien=0, barres=1, galerie=2, coffre_toit=3, aileron=4, antenne=5, autocollants=6, bache=7, attelage=8, gyrophare=9, lumineux=10, rames=12, toit=32)  # toit : deuxième couleur (toit contrasté, bandes)
class Lot:
    """Une pile de morceaux. mat : nom de matière ou tableau de noms par triangle."""
    def __init__(s): s.P, s.N, s.F, s.T, s.B, s.C, s.U, s.n = [], [], [], [], [], [], [], 0
    def ajoute(s, P, F, mat, feu='rien', roue=0, tourne=0, option=0, uv=None, N=None, angle=40, couleur=None, inverse=False):
        P = np.asarray(P, float); F = np.asarray(F, np.int64)
        if not len(F): return s
        if inverse: F = F[:, ::-1]
        if isinstance(mat, np.ndarray):
            for m in np.unique(mat): k = mat == m; s.ajoute(P, F[k], str(m), feu, roue, tourne, option, uv, N if N is not None else None, angle, couleur)
            return s
        if N is None: P2, N2, F2, src = normales(P, F, angle=angle); uv2 = None if uv is None else np.asarray(uv)[src]
        else:
            u, inv = np.unique(F, return_inverse=True); P2, N2, F2 = P[u], np.asarray(N)[u], inv.reshape(-1, 3); uv2 = None if uv is None else np.asarray(uv)[u]; src = u
        c, r, m, v, p = MAT[mat]; k = len(P2); a = ALPHA.get(mat, p)
        if couleur is not None: c = couleur
        c = np.asarray(c, float); T = np.empty((k, 4)); T[:, :3] = np.sqrt(np.clip(c[src] if c.ndim == 2 else c, 0, 1)); T[:, 3] = a
        s.P.append(P2); s.N.append(N2); s.F.append(F2 + s.n); s.T.append(T); s.B.append(np.tile([r, m, v, 1.0], (k, 1))); s.C.append(np.tile([FEU[feu], roue, tourne, (VITRES.get(option, 0) if mat.startswith('verre') else OPTIONS.get(option, 0)) if isinstance(option, str) else option, 0], (k, 1))); s.U.append(np.zeros((k, 2)) if uv2 is None else uv2); s.n += k; return s
    def fond(s):
        z = lambda L, w: np.concatenate(L) if L else np.zeros((0, w)); return dict(P=z(s.P, 3), N=z(s.N, 3), F=z(s.F, 3).astype(np.int64), T=z(s.T, 4), B=z(s.B, 4), C=z(s.C, 5), U=z(s.U, 2))
    def verse(s, o, M=None, miroir=False, roue=None, piece=None, option=None):
        """Copie un autre lot, avec une matrice 4×4 éventuelle."""
        d = o.fond() if isinstance(o, Lot) else o
        P, N, F, C = d['P'], d['N'], d['F'], d['C'].copy()
        if M is not None: P = P @ M[:3, :3].T + M[:3, 3]; N = N @ np.linalg.inv(M[:3, :3]); N = N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; F = F if np.linalg.det(M[:3, :3]) > 0 else F[:, ::-1]
        if roue is not None: C[:, 1] = roue
        if piece is not None: C[:, 4] = PIECES.index(piece) if isinstance(piece, str) else piece
        if option is not None: C[:, 3] = OPTIONS.get(option, option)
        s.P.append(P); s.N.append(N); s.F.append(F + s.n); s.T.append(d['T']); s.B.append(d['B']); s.C.append(C); s.U.append(d['U']); s.n += len(P); return s
def canal(C): C = np.asarray(C); return np.stack([C[:, 0], C[:, 1]+16*((C[:, 1] > 0) & (C[:, 2] < .5)), C[:, 4], C[:, 3]], 1).astype(np.uint8)
def objet(nom, d, extras=None, uv=True):
    """Prépare un lot pour l'écriture glb."""
    d = d.fond() if isinstance(d, Lot) else d; u8 = lambda a: np.clip(np.round(a*255), 0, 255).astype(np.uint8)
    A = dict(POSITION=d['P'].astype(np.float32), NORMAL=d['N'].astype(np.float32), _TEINTE=u8(d['T']), _PBR=u8(d['B']), _CANAL=canal(d['C']))
    if uv and np.abs(d['U']).max(initial=0) > 0: A['TEXCOORD_0'] = d['U'].astype(np.float32)
    return dict(nom=nom, attrs=A, F=d['F'], extras=extras)
def couleurs(d): return d['T'][:, :3]**2*np.where(d['T'][:, 3:] > .5, np.array([[.42, .02, .03]]), 1.0), 1-d['B'][:, 0]
