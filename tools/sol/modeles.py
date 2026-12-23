"""Modèles du mobilier urbain, construits par le calcul (chanfreins, tubes, pièces tournées) -> public/assets/rues/mobilier.pk
Un modèle = { niveaux: [ {pos mm int16, nrm int8 + brillance, coul uint8 + métal, idx} ... ] } ; +z = face avant ; pied à y = 0."""
import sys, os, json
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../ville')); import paquet
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def hexa(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
FONTE, GRIS, ANTH, ACIER, VERTL = hexa('#23282a'), hexa('#6d7276'), hexa('#3a3e42'), hexa('#a3a8ab'), hexa('#1f3a30')
class M:
    """maillage en construction ; matière courante : couleur, rugosité, métal, lueur"""
    def __init__(s, n=1.0): s.P, s.N, s.C, s.R, s.I, s.k = [], [], [], [], [], 0; s.n = n; s.mat(FONTE)
    def mat(s, c, r=.55, m=.0, e=0.): s.c, s.r, s.m, s.e = np.asarray(c if not isinstance(c, str) else hexa(c), float), r, m, e; return s
    def seg(s, n): return max(4, int(round(n * s.n)))
    def aj(s, p, nr, i):
        p, nr, i = np.asarray(p, float), np.asarray(nr, float), np.asarray(i, int); s.P.append(p); s.N.append(nr / np.maximum(np.linalg.norm(nr, axis=1), 1e-9)[:, None]); s.C.append(np.tile(s.c, (len(p), 1))); s.R.append(np.tile([s.r, s.m, s.e], (len(p), 1))); s.I.append(i.reshape(-1, 3) + s.k); s.k += len(p)
    def quad(s, a, b, c, d): a, b, c, d = map(lambda q: np.asarray(q, float), (a, b, c, d)); n = np.cross(b - a, c - a); s.aj([a, b, c, d], [n] * 4, [0, 1, 2, 0, 2, 3])
    def boite(s, c, t, ch=.01, rot=0., pente=None):
        """boîte chanfreinée centrée en c, dimensions t, tournée de rot autour de y"""
        c, h = np.asarray(c, float), np.asarray(t, float) / 2; ch = min(ch, h.min() * .45) if s.n > .6 else 0; co, si = np.cos(rot), np.sin(rot); R = np.array([[co, 0, si], [0, 1, 0], [-si, 0, co]])
        def f(q): q = np.asarray(q, float); return (q @ R.T) + c
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            for sg in (-1, 1):
                q = np.zeros((4, 3)); q[:, ax] = sg * h[ax]; q[:, u] = np.array([-1, 1, 1, -1]) * (h[u] - ch) * sg; q[:, v] = np.array([-1, -1, 1, 1]) * (h[v] - ch); p = f(q); s.quad(*p)
        if ch > 0:
            for ax in range(3):
                u, v = (ax + 1) % 3, (ax + 2) % 3
                for a in (-1, 1):
                    for b in (-1, 1):
                        q = np.zeros((4, 3)); L = h[ax] - ch; q[:, ax] = [-L, L, L, -L]; q[:2, u] = a * h[u]; q[:2, v] = b * (h[v] - ch); q[2:, u] = a * (h[u] - ch); q[2:, v] = b * h[v]
                        if a * b < 0: q = q[::-1]
                        s.quad(*f(q))
            for a in (-1, 1):
                for b in (-1, 1):
                    for d in (-1, 1):
                        q = np.array([[a * h[0], b * (h[1] - ch), d * (h[2] - ch)], [a * (h[0] - ch), b * h[1], d * (h[2] - ch)], [a * (h[0] - ch), b * (h[1] - ch), d * h[2]]]); q = q if a * b * d > 0 else q[::-1]; p = f(q); n = np.cross(p[1] - p[0], p[2] - p[0]); s.aj(p, [n] * 3, [0, 1, 2])
    def tour(s, prof, n=16, c=(0, 0, 0), cote=None, axe='y'):
        """pièce tournée : prof = [(rayon, hauteur)] ; cote = section polygonale nette"""
        n = cote or s.seg(n); prof = np.asarray(prof, float); a = np.arange(n + 1) / n * 2 * np.pi + (np.pi / n if cote else 0)
        t = np.diff(prof, axis=0); nr = np.stack([t[:, 1], -t[:, 0]], 1); nr /= np.maximum(np.linalg.norm(nr, axis=1), 1e-9)[:, None]
        for k in range(len(prof) - 1):
            if np.allclose(prof[k], prof[k + 1]): continue
            n0 = nr[k] + (nr[k - 1] if k and nr[k] @ nr[k - 1] > .75 else 0); n1 = nr[k] + (nr[k + 1] if k + 1 < len(nr) and nr[k] @ nr[k + 1] > .75 else 0)
            if cote:
                for i in range(n):
                    p = [(prof[q][0] * np.cos(a[j]), prof[q][1], prof[q][0] * np.sin(a[j])) for q, j in ((k, i), (k + 1, i), (k + 1, i + 1), (k, i + 1))]; s._o(p, c, axe)
            else:
                P = np.concatenate([np.stack([prof[q][0] * np.cos(a), np.full(n + 1, prof[q][1]), prof[q][0] * np.sin(a)], 1) for q in (k, k + 1)]); Nn = np.concatenate([np.stack([m[0] * np.cos(a), np.full(n + 1, m[1]), m[0] * np.sin(a)], 1) for m in (n0, n1)]); i = np.arange(n); I = np.concatenate([np.stack([i, i + n + 1, i + n + 2], 1), np.stack([i, i + n + 2, i + 1], 1)])
                if axe == 'z': P, Nn = P[:, [0, 2, 1]] * [1, -1, 1], Nn[:, [0, 2, 1]] * [1, -1, 1]
                elif axe == 'x': P, Nn = P[:, [1, 0, 2]] * [1, 1, 1], Nn[:, [1, 0, 2]]; I = I[:, ::-1]
                s.aj(P + np.asarray(c), Nn, I)
    def _o(s, p, c, axe): p = np.array(p) + np.asarray(c); s.quad(*p)
    def tube(s, pts, r, n=8, ferme=False):
        """tube le long d'une ligne ; r : rayon ou liste"""
        n = s.seg(n); P = np.asarray(pts, float); r = np.broadcast_to(r, len(P)); t = np.gradient(P, axis=0) if len(P) > 2 else np.tile(P[1] - P[0], (2, 1)); t /= np.maximum(np.linalg.norm(t, axis=1), 1e-9)[:, None]
        up = np.array([0, 0, 1.]) if abs(t[0] @ [0, 0, 1.]) < .8 else np.array([1., 0, 0]); a = np.arange(n + 1) / n * 2 * np.pi; V, W = [], []
        for k in range(len(P)): x = np.cross(up, t[k]); x /= np.linalg.norm(x); y = np.cross(t[k], x); up = y; d = np.outer(np.cos(a), x) + np.outer(np.sin(a), y); V.append(P[k] + d * r[k]); W.append(d)
        m = n + 1; I = []
        for k in range(len(P) - 1):
            i = np.arange(n) + k * m; I += [np.stack([i, i + 1, i + m + 1], 1), np.stack([i, i + m + 1, i + m], 1)]
        s.aj(np.concatenate(V), np.concatenate(W), np.concatenate(I))
        for k, sg in ((0, -1), (len(P) - 1, 1)): p = V[k][:-1]; s.aj(np.concatenate([[P[k]], p]), np.tile(t[k] * sg, (n + 1, 1)), [(0, 1 + (i + 1) % n, 1 + i) if sg < 0 else (0, 1 + i, 1 + (i + 1) % n) for i in range(n)])
    def fin(s):
        P, N, C, R, I = map(np.concatenate, (s.P, s.N, s.C, s.R, s.I))
        # sens des faces accordé aux normales
        f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); g = (f * (N[I].mean(1))).sum(1) < 0; I[g] = I[g][:, ::-1]; I = I[np.linalg.norm(f, axis=1) > 1e-9]
        o = np.clip(.62 + P[:, 1] * .9, .62, 1) * np.where(N[:, 1] < -.5, .7, 1); C = C * np.where(R[:, 2] > 0, 1, o)[:, None]; return P, N, C, R, I
MODS = {}
def modele(f): MODS[f.__name__] = f; return f
# ---------- éclairage ----------
def lanterne(m, y, x=0, z=0):
    """lanterne à quatre faces, style lyonnais"""
    m.mat(FONTE, .5, .3); m.tour([(.035, 0), (.06, .04), (.05, .07), (.115, .1), (.12, .13)], 10, (x, y, z)); m.mat((1, .93, .78), .3, 0, .9); m.tour([(.118, .13), (.185, .52)], c=(x, y, z), cote=4); m.mat(FONTE, .5, .3)
    for k in range(4): a = np.pi / 4 + k * np.pi / 2; m.tube([(x + .118 * np.cos(a), y + .13, z + .118 * np.sin(a)), (x + .186 * np.cos(a), y + .53, z + .186 * np.sin(a))], .011, 5)
    m.tour([(.2, .51), (.215, .55), (.15, .63), (.075, .69), (.07, .74), (.085, .755), (.03, .8), (.02, .87), (0, .89)], c=(x, y, z), cote=4)
@modele
def candelabre(m, bras=0):
    m.mat(FONTE, .5, .35); m.tour([(.24, 0), (.24, .1), (.21, .13), (.2, .5), (.225, .53), (.225, .58), (.15, .63), (.125, .8), (.14, .83), (.105, .87)], c=(0, 0, 0), cote=8)
    m.tour([(.082, .85), (.095, .95), (.075, 1.05), (.062, 2.4), (.075, 2.44), (.075, 2.5), (.055, 2.56), (.045, 3.35), (.07, 3.4), (.07, 3.46), (.04, 3.5)], 12)
    if m.n > .6:
        for k in range(8): a = k * np.pi / 4; m.tube([(.075 * np.cos(a), 1.08, .075 * np.sin(a)), (.062 * np.cos(a), 2.36, .062 * np.sin(a))], .009, 4)
    m.tube([(-.33, 3.3, 0), (.33, 3.3, 0)], .014, 6); m.tour([(0, -.03), (.025, 0), (0, .03)], 6, (-.33, 3.3, 0)); m.tour([(0, -.03), (.025, 0), (0, .03)], 6, (.33, 3.3, 0)); lanterne(m, 3.5)
@modele
def candelabre_double(m):
    m.mat(FONTE, .5, .35); m.tour([(.34, 0), (.34, .14), (.29, .18), (.27, .85), (.31, .89), (.31, .96), (.2, 1.02), (.17, 1.25), (.19, 1.3), (.13, 1.36)], c=(0, 0, 0), cote=8); m.tour([(.1, 1.34), (.12, 1.5), (.09, 1.65), (.07, 3.6), (.095, 3.66), (.095, 3.74), (.06, 3.82), (.05, 4.7), (.08, 4.75), (.05, 4.85)], 12)
    for g in (-1, 1): t = np.linspace(0, 1, 9); m.tube(np.stack([g * (.06 + .62 * t), 4.05 + .42 * np.sin(t * 2.6) - .05 * t, 0 * t], 1), .022, 6); t = np.linspace(0, 5.5, 14); r = .15 * (1 - t / 7); m.tube(np.stack([g * (.3 + r * np.cos(t)), 4.0 + r * np.sin(t), 0 * t], 1), .013, 5); lanterne(m, 4.2, g * .68)
    lanterne(m, 4.85)
@modele
def mat_crosse(m):
    m.mat(ANTH, .45, .4); m.tour([(.1, 0), (.1, 1.1), (.085, 1.14), (.06, 5.8)], 12); t = np.linspace(0, 1, 8); m.tube(np.stack([0 * t, 5.75 + .95 * np.sin(t * np.pi / 2), 1.5 * (1 - np.cos(t * np.pi / 2))], 1), np.linspace(.055, .035, 8), 8); m.boite((0, 6.7, 1.85), (.24, .075, .7), .03); m.mat((1, .95, .86), .3, 0, 1.); m.boite((0, 6.655, 1.9), (.18, .02, .5), 0); m.mat(ANTH); m.boite((0, .75, .097), (.1, .32, .012), .003)
@modele
def mat_place(m):
    m.mat(GRIS, .4, .5); m.tour([(.11, 0), (.11, .9), (.09, .93), (.06, 4.1)], 12); m.tour([(.06, 4.1), (.09, 4.12), (.09, 4.2)], 12); m.mat((1, .95, .86), .3, 0, .8); m.tour([(.085, 4.2), (.085, 4.5)], 12); m.mat(GRIS, .4, .5); m.tour([(.27, 4.5), (.29, 4.53), (.2, 4.6), (0, 4.63)], 16); m.tour([(0, 4.5), (.27, 4.5)], 16)
@modele
def console(m):
    m.mat(FONTE, .5, .35); m.boite((0, 0, .015), (.13, .5, .03), .008); t = np.linspace(0, 1, 9); m.tube(np.stack([0 * t, .1 + .28 * np.sin(t * 2.7), .02 + .8 * t], 1), .017, 6); t = np.linspace(0, 5.5, 12); r = .13 * (1 - t / 7); m.tube(np.stack([0 * t, .02 + r * np.sin(t), .3 + r * np.cos(t)], 1), .011, 5); lanterne(m, -.62, 0, .82); m.mat(FONTE); m.tube([(0, .28, .82), (0, .2, .82)], .012, 5)
# ---------- assises, propreté, vélos ----------
def lattes(m, y, z0, z1, n, L, ep=.035, inc=0.):
    m.mat('#7a5433', .7); w = (z1 - z0) / n
    for k in range(n): z = z0 + w * (k + .5); m.boite((0, y + inc * k, z), (L, ep, w * .8), .008)
@modele
def banc(m):
    L = 1.9
    for x in (-.78, .78):
        m.mat(FONTE, .5, .3); m.tube([(x, 0, .3), (x, .2, .24), (x, .42, .28)], .022, 6); m.tube([(x, 0, -.3), (x, .22, -.2), (x, .42, -.18), (x, .84, -.33)], .022, 6); m.tube([(x, .41, -.2), (x, .41, .3)], .02, 6); m.tube([(x, .62, -.24), (x, .64, .2), (x, .42, .28)], .014, 5)
    lattes(m, .44, -.18, .3, 5 if m.n > .6 else 2, L); m.mat('#7a5433', .7)
    for k in range(3): y = .56 + k * .115; m.boite((0, y, -.215 - k * .038), (L, .085, .032), .008)
@modele
def banc_droit(m):
    for x in (-.7, .7): m.mat(FONTE, .5, .3); m.boite((x, .2, 0), (.06, .4, .4), .01)
    lattes(m, .43, -.24, .24, 5 if m.n > .6 else 1, 1.8, .045)
@modele
def banc_pierre(m): m.mat('#aaa59b', .85); m.boite((0, .22, 0), (1.9, .44, .5), .02)
@modele
def corbeille(m):
    m.mat(ANTH, .5, .3); m.tour([(.03, 0), (.03, 1.05)], 8); m.tour([(.12, 0), (.12, .012), (.03, .02)], 10); r = .19; c = (0, 0, .21)
    n = 18 if m.n > .6 else 8
    for k in range(n): a = k / n * 6.2832; m.boite((r * np.cos(a), .62, .21 + r * np.sin(a)), (.012, .6, .045), 0, -a)
    m.mat((.42, .45, .44), .35); m.tour([(.0, .34), (.16, .34), (.175, .9)], 12, c); m.mat(ANTH, .5, .3); m.tour([(.2, .3), (.2, .33)], 14, c); m.tour([(.178, .92), (.205, .92), (.205, .95), (.178, .95)], 14, c); m.tour([(.0, 1.18), (.2, 1.13), (.215, 1.1), (.2, 1.1), (0, 1.14)], 14, c)
    for a in (.6, 2.5, 4.7): m.tube([(.19 * np.cos(a), .93, .21 + .19 * np.sin(a)), (.19 * np.cos(a), 1.12, .21 + .19 * np.sin(a))], .008, 4)
@modele
def arceau(m): m.mat(ACIER, .35, .7); t = np.linspace(0, np.pi / 2, 5); q = [(-.38, 0, 0), (-.38, .62, 0)] + [(-.38 + .16 * (1 - np.cos(a)), .66 + .16 * np.sin(a), 0) for a in t] + [(.38 - .16 * (1 - np.cos(a)), .66 + .16 * np.sin(a), 0) for a in t[::-1]] + [(.38, .62, 0), (.38, 0, 0)]; m.tube(q, .025, 8); m.tube([(-.38, .4, 0), (.38, .4, 0)], .014, 6)
@modele
def potelet(m): m.mat('#3b4043', .42, .35); m.tour([(.038, 0), (.038, 1.03), (.034, 1.036), (.034, 1.05), (.038, 1.056), (.038, 1.085), (.031, 1.104), (.018, 1.113), (0, 1.115)], 12)      # tube d'acier gris, tel que sur les photos de rue de 2023 à 2025
@modele
def borne_pierre(m): m.mat('#a49f94', .85); m.tour([(.2, 0), (.19, .5), (.17, .6), (.1, .66), (0, .68)], 12)
@modele
def borne_ronde(m): m.mat('#b9b6ae', .85); m.tour([(.21, 0), (.21, .43), (.2, .462), (.18, .478), (0, .482)], 20)
@modele
def borne_carree(m): m.mat('#bab4a8', .85); m.boite((0, .23, 0), (.34, .46, .34), .015)
@modele
def borne_cube(m): m.mat('#bcb9b1', .85); m.boite((0, .25, 0), (.6, .5, .6), .02)
@modele
def colonne_lumineuse(m):
    """pilier de pierre carré à fente lumineuse (rangées de la place des Terreaux) : forme simple, sans le décor de l'œuvre"""
    m.mat('#a3a098', .8); m.boite((0, 1.5, 0), (.42, 3., .42), .012); m.mat('#8f8c84', .8); m.boite((0, .03, 0), (.5, .06, .5), .005)
    for q in range(4): a = q * np.pi / 2; m.mat((1, .95, .86), .3, 0, .8); m.boite((.2115 * np.sin(a), 2.45, .2115 * np.cos(a)), (.1, .7, .004), 0, -a)
@modele
def velo_station(m):
    m.mat(GRIS, .45, .4); m.boite((0, .38, 1.0), (.16, .76, .2), .03); m.mat(ACIER, .3, .6); m.boite((0, .74, .9), (.1, .08, .16), .02)
    m.mat('#a32a2a', .4, .1); velo(m)
def velo(m):
    c = m.c; f = lambda *p: [(0, y, z) for y, z in p]; m.tube(f((.3, -.15), (.72, -.32)), .02, 6); m.tube(f((.3, -.15), (.45, .3), (.72, .42)), .03, 6); m.tube(f((.42, -.2), (.6, .38)), .018, 6); m.tube(f((.33, -.52), (.3, -.15)), .014, 5); m.tube(f((.33, .55), (.62, .45), (.95, .34)), .017, 6); m.mat('#1c1c1e', .8)
    for z in (-.52, .55):
        a = np.linspace(0, 2 * np.pi, m.seg(18) + 1); m.tube([(0, .33 + .31 * np.sin(q), z + .31 * np.cos(q)) for q in a], .02, 5)
        m.mat(ACIER, .35, .7)
        for k in range(4 if m.n > .6 else 2): q = k * np.pi / 4; m.tube([(0, .33 - .3 * np.sin(q), z - .3 * np.cos(q)), (0, .33 + .3 * np.sin(q), z + .3 * np.cos(q))], .003, 3)
        m.mat('#1c1c1e', .8)
    m.boite((0, .9, -.38), (.15, .05, .25), .02); m.tube([(-.27, .98, .22), (-.1, .98, .33), (.1, .98, .33), (.27, .98, .22)], .014, 5); m.mat(c, .4, .1); m.tube([(0, .72, -.32), (0, .9, -.38)], .014, 5); m.tube([(0, .34 + .36 * np.sin(q), -.52 + .36 * np.cos(q)) for q in np.linspace(.2, 2.9, 7)], .022, 4); m.mat('#8b8f92', .5, .4); m.boite((0, .82, .62), (.34, .2, .24), .02)
# ---------- signalisation ----------
@modele
def feu(m):
    """feu tricolore : caisson à y 2,35-3,25, répétiteur à 1,45 m, feu piétons à gauche ; les lentilles sont posées par le jeu"""
    m.mat('#50565a', .45, .4); m.tour([(.075, 0), (.075, .9), (.06, .93), (.055, 3.3), (0, 3.33)], 12); m.mat('#15171a', .5)
    m.boite((0, 2.8, .16), (.27, .86, .2), .03); m.boite((0, 1.55, .12), (.13, .36, .12), .02); m.boite((-.2, 2.35, 0), (.18, .46, .22), .03, np.pi / 2)
    for y in (2.52, 2.8, 3.08): a = np.linspace(-.3, np.pi + .3, m.seg(12)); [m.quad((.105 * np.cos(p), y + .105 * np.sin(p), .26), (.105 * np.cos(q), y + .105 * np.sin(q), .26), (.105 * np.cos(q), y + .105 * np.sin(q) + .0, .42), (.105 * np.cos(p), y + .105 * np.sin(p), .42)) for p, q in zip(a[:-1], a[1:])]
@modele
def poteau_panneau(m): m.mat(ACIER, .4, .6); m.tour([(.03, 0), (.03, 2.75), (0, 2.76)], 8)
@modele
def poteau_arret(m): m.mat(ANTH, .45, .3); m.tour([(.04, 0), (.04, 2.6), (0, 2.61)], 10); m.mat('#c8362f', .5); m.boite((.26, 2.32, 0), (.44, .44, .04), .01); m.mat('#e9e9e6', .5); m.boite((.26, 1.55, 0), (.4, .8, .03), .008)
@modele
def totem_metro(m): m.mat(ANTH, .4, .4); m.boite((0, 1.6, 0), (.16, 3.2, .16), .02); m.mat('#e2662b', .4, 0, .25); m.boite((0, 3.45, 0), (.7, .7, .7), .04)
# ---------- services ----------
@modele
def boite_lettres(m):
    J = '#f4b814'; m.mat('#2b2d30', .6); m.boite((0, .2, 0), (.12, .4, .12), .01); m.boite((0, .02, 0), (.36, .04, .3), .01); m.mat(J, .4); m.boite((0, .92, 0), (.56, 1.04, .42), .045); m.mat('#17181a', .6); m.boite((-.13, 1.22, .205), (.2, .035, .02), .004); m.boite((.13, 1.22, .205), (.2, .035, .02), .004); m.mat('#f7f5ee', .5); m.boite((0, .95, .211), (.4, .26, .006), .002); m.mat('#1d3f7a', .5); m.boite((0, 1.1, .213), (.42, .03, .006), 0)
@modele
def abribus(m):
    m.mat(ANTH, .4, .4); L, P = 4.0, 1.5
    for x in (-L / 2 + .1, 0, L / 2 - .1): m.boite((x, 1.2, -P / 2 + .1), (.07, 2.4, .09), .012)
    m.boite((0, 2.47, .05), (L + .15, .12, P + .15), .03); m.boite((0, .1, -P / 2 + .1), (L - .2, .05, .04), .008); m.boite((0, 2.3, -P / 2 + .1), (L - .2, .05, .04), .008); m.boite((L / 2 - .1, 1.2, P / 2 - .1), (.07, 2.4, .07), .012); m.mat('#f2f0ea', .4, 0, .35); m.boite((0, 2.405, .05), (L - .6, .012, .25), 0); m.mat(ANTH, .5, .2)
    m.boite((L / 2 - .1, 1.25, 0), (.14, 1.95, 1.3), .02); m.mat('#7a5433', .7); m.boite((-.5, .47, -P / 2 + .35), (2.0, .045, .32), .012); m.mat(ANTH, .5, .3); m.boite((-1.2, .24, -P / 2 + .35), (.05, .45, .26), .01); m.boite((.2, .24, -P / 2 + .35), (.05, .45, .26), .01)
@modele
def sucette(m): m.mat(ANTH, .4, .4); m.boite((0, .28, 0), (.5, .56, .13), .015); m.boite((0, 1.55, 0), (1.35, 2.0, .2), .05)
@modele
def colonne(m):
    m.mat(VERTL, .5, .1); m.tour([(.72, 0), (.72, .28), (.68, .32), (.64, .34)], 24); m.tour([(.66, 2.85), (.8, 2.92), (.84, 3.02), (.8, 3.1), (.72, 3.14), (.6, 3.45), (.34, 3.72), (.12, 3.86), (.1, 4.0), (.13, 4.06), (.03, 4.16), (0, 4.3)], 24); m.mat('#d8d2c2', .8); m.tour([(.64, .34), (.64, 2.85)], 24)
    k = ['#a8462f', '#c9a13b', '#3f6275', '#8a8a86', '#59704a', '#b98a6a', '#2f3b4c', '#caa98c']
    for i in range(8): m.mat(k[i], .8); a = i * np.pi / 4; m.boite((.645 * np.sin(a), 1.62 + .1 * (i % 2), .645 * np.cos(a)), (.4, 1.5 + .2 * (i % 3), .012), 0, a)
@modele
def horodateur(m): m.mat('#59626b', .45, .3); m.boite((0, .82, 0), (.3, 1.64, .24), .03); m.mat('#25476f', .5); m.boite((0, 1.48, .122), (.24, .2, .01), .003); m.mat('#9fb0a4', .3, 0, .15); m.boite((0, 1.28, .124), (.15, .08, .008), 0); m.mat('#1b2026', .5); m.boite((0, 1.08, .124), (.18, .14, .008), 0); m.mat('#1b2a44', .3, .3); m.boite((0, 1.72, 0), (.34, .025, .3), .005)
@modele
def borne_incendie(m): m.mat('#b3201c', .45); m.tour([(.13, 0), (.13, .05), (.1, .08), (.1, .62), (.125, .65), (.125, .72), (.09, .8), (.04, .84), (.04, .9), (0, .9)], 14); m.tour([(0, .1), (.05, .1), (.05, .17), (0, .17)], 10, (0, .5, 0), axe='z'); m.tour([(0, .1), (.04, .1), (.04, .16), (0, .16)], 10, (0, .5, 0), axe='x')
@modele
def armoire(m): m.mat('#a9a695', .6); m.boite((0, .67, 0), (1.15, 1.3, .4), .015); m.mat('#8e8b7c', .6); m.boite((0, .03, 0), (1.1, .06, .36), .005); m.boite((0, 1.34, 0), (1.21, .05, .46), .012); m.mat('#6f6d62', .6); m.boite((0, .67, .201), (.008, 1.2, .006), 0); m.boite((.06, .75, .205), (.02, .14, .02), .004)
@modele
def silo(m): m.mat('#4b5a4b', .6); m.boite((0, .8, 0), (1.35, 1.6, 1.15), .12); m.mat('#3c7a4a', .55); m.boite((0, 1.63, 0), (1.25, .12, 1.05), .05); m.mat('#151515', .7); m.tour([(0, .0), (.11, .0), (.11, .02), (0, .02)], 14, (0, 1.25, .575), axe='z')
@modele
def sanisette(m): m.mat('#5c6463', .5, .2); m.boite((0, 1.3, 0), (3.3, 2.6, 2.1), .25); m.mat('#404645', .5, .3); m.boite((0, 2.68, 0), (3.5, .18, 2.3), .08); m.boite((.5, 1.1, 1.06), (.95, 2.1, .03), .01); m.mat('#d8dcd8', .4, 0, .3); m.boite((-.6, 1.6, 1.06), (.5, .3, .02), 0)
@modele
def kiosque(m):
    m.mat(VERTL, .5, .1); m.tour([(1.35, 0), (1.35, .18), (1.3, .2), (1.3, 2.35), (1.6, 2.45), (1.75, 2.6), (1.65, 2.72), (1.1, 3.0), (.45, 3.35), (.3, 3.4), (.3, 3.6), (.1, 3.8), (0, 4.1)], cote=8); m.mat('#c9b98f', .6, 0, .1)
    for i in range(8): a = i * np.pi / 4; m.boite((1.215 * np.sin(a), 1.35, 1.215 * np.cos(a)), (.78, 1.5, .02), 0, a)
@modele
def fontaine(m): m.mat(VERTL, .5, .2); m.tour([(.17, 0), (.17, .1), (.13, .14), (.12, .8), (.15, .84), (.15, .92), (.1, 1.0), (.05, 1.1), (0, 1.12)], 12); m.mat('#b08a45', .35, .8); m.tube([(0, .72, .1), (0, .73, .2), (0, .67, .23)], .014, 6); m.mat(FONTE); m.tour([(.16, 0), (.18, .02), (.18, .05), (.14, .05), (.12, .03), (0, .03)], 12, (0, 0, .32))
@modele
def barriere(m): m.mat(FONTE, .5, .3); m.tube([(-.95, 0, 0), (-.95, .9, 0), (.95, .9, 0), (.95, 0, 0)], .024, 6); m.tube([(-.95, .45, 0), (.95, .45, 0)], .016, 5); m.tube([(-.95, .1, 0), (.95, .88, 0)], .012, 5); m.tube([(-.95, .88, 0), (.95, .1, 0)], .012, 5)
@modele
def borne_fonte(m): m.mat(FONTE, .5, .3); m.tour([(.13, 0), (.13, .06), (.105, .1), (.1, .16), (.085, .6), (.1, .63), (.1, .68), (.075, .72), (.075, .76), (.1, .8), (.105, .87), (.085, .94), (.04, .98), (0, .99)], 14)
@modele
def coffret(m): m.mat('#b5b1a2', .6); m.boite((0, .06, 0), (.5, .12, .2), .006); m.boite((0, .62, 0), (.56, 1.0, .24), .012); m.boite((0, 1.14, .01), (.6, .05, .28), .012); m.mat('#7e7b70', .6); m.boite((.2, .68, .122), (.03, .09, .012), .003); m.boite((0, .62, .1205), (.5, .9, .003), 0)
@modele
def borne_velov(m):
    m.mat('#53585c', .45, .35); m.boite((0, .06, 0), (.62, .12, .34), .01); m.boite((0, 1.2, 0), (.54, 2.2, .24), .03); m.mat('#a32a2a', .45, .1); m.boite((0, 2.36, 0), (.6, .16, .3), .03); m.mat('#0f1518', .25, .1, .12); m.boite((0, 1.42, .122), (.26, .2, .01), .004); m.mat('#1a1c1e', .5, .2); m.boite((0, 1.16, .124), (.22, .16, .012), .004); m.boite((0, .98, .124), (.14, .05, .014), .004); m.mat('#e8e6df', .5, 0, .08); m.boite((0, 1.85, .122), (.42, .46, .008), .003)
@modele
def borne_recharge(m):
    m.mat('#d9dbd8', .4, .1); m.boite((0, .05, 0), (.42, .1, .32), .01); m.boite((0, .8, 0), (.34, 1.5, .24), .04); m.mat('#2f6d8c', .45); m.boite((0, 1.46, 0), (.345, .14, .245), .035); m.mat('#101417', .3, .1, .1); m.boite((0, 1.22, .121), (.2, .14, .008), .003); m.mat('#1a1c1e', .5, .2)
    for g in (-1, 1): m.tour([(0, 0), (.045, 0), (.045, .03), (.03, .035), (0, .02)], 10, (g * .172, .85, 0), axe='x')
    m.tube([(-.18, .85, .02), (-.26, .6, .06), (-.24, .2, .1), (-.19, .12, .04)], .012, 5)
@modele
def grande_affiche(m):
    m.mat(ANTH, .4, .4); m.boite((0, .06, 0), (1.0, .12, .5), .02); m.boite((0, 1.25, 0), (.42, 2.5, .3), .03); m.boite((0, 3.75, 0), (3.6, 2.7, .3), .05); m.mat('#d9d7cf', .5, 0, .12); m.boite((0, 3.75, .152), (3.3, 2.4, .004), 0); m.boite((0, 3.75, -.152), (3.3, 2.4, .004), 0)
@modele
def mat_couronne(m):
    """grands mâts de la place Bellecour : fût de 15 m et couronne de douze projecteurs (vus sur la photo de 2023)"""
    m.mat('#5c6266', .4, .5); m.tour([(.3, 0), (.3, .04), (.19, .08), (.18, 1.4), (.16, 1.46), (.1, 14.2), (.05, 15.2), (0, 15.4)], 14); a = np.linspace(0, 2 * np.pi, m.seg(24) + 1); m.tube(np.stack([1.25 * np.cos(a), 0 * a + 14.4, 1.25 * np.sin(a)], 1), .035, 6)
    for k in range(4): q = k * np.pi / 2 + .4; m.tube([(.08 * np.cos(q), 13.7, .08 * np.sin(q)), (1.25 * np.cos(q), 14.4, 1.25 * np.sin(q))], .03, 5)
    for k in range(12): q = k * np.pi / 6; c, d = np.cos(q), np.sin(q); m.mat('#3c4144', .45, .4); m.boite((1.33 * c, 14.32, 1.33 * d), (.26, .3, .3), .03, -q); m.mat((1, .95, .86), .3, 0, 1.); m.boite((1.36 * c, 14.165, 1.36 * d), (.2, .012, .24), 0, -q)
if __name__ == '__main__':
    it, meta = {}, {}
    for nom, f in MODS.items():
        meta[nom] = []
        for k, n in enumerate((1.0, .42)):
            m = M(n); f(m); P, N, C, R, I = m.fin(); u, inv = np.unique(np.concatenate([np.round(P * 1000), np.round(N * 127), np.round(C * 255), np.round(R * 255)], 1), axis=0, return_inverse=True); I = inv.reshape(-1)[I]; b = u[:, :3].astype(np.int16).tobytes(); b += b'\0' * (-len(b) % 4)
            b += np.concatenate([u[:, 3:6].astype(np.int8).view(np.uint8), u[:, 9:10].astype(np.uint8), u[:, 6:9].astype(np.uint8), u[:, 10:11].astype(np.uint8), u[:, 11:12].astype(np.uint8)], 1).tobytes(); b += b'\0' * (-len(b) % 4) + I.astype(np.uint16).tobytes(); it[f'{nom}_{k}'] = (b, 'bin.gz'); meta[nom].append([len(u), I.size])
    paquet.ecrit(RAC + '/public/assets/rues/mobilier.pk', {'meta': (meta, 'json.gz'), **it}); print({k: [q[1] // 3 for q in v] for k, v in meta.items()}, os.path.getsize(RAC + '/public/assets/rues/mobilier.pk') // 1024, 'Ko')
