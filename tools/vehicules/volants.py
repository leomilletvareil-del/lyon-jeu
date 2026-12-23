"""Recettes des engins volants : hélicoptère léger (civil et police) et montgolfière. Rotors : « mobile2 » (principal, axe vertical) et « mobile3 » (anticouple, axe x) ; le jeu les fait tourner."""
from deuxroues import *
from carrosserie import dehors
def _pale(E, a, r0, r1, c, ep, piece, y, vrillage=6, mat='laque', bout='blanc'):
    """Pale d'un rotor : profil d'aile du pied au bout."""
    S = []
    for t in np.linspace(0, 1, 9):
        r = r0+(r1-r0)*t; an = np.linspace(0, 2*np.pi, 13)[:-1]; e = np.stack([c/2*np.cos(an)-c*.10, ep*np.sin(an)*(1-.35*np.cos(an))], 1); v = np.radians(vrillage*(1-t)); e = np.stack([e[:, 0]*np.cos(v)-e[:, 1]*np.sin(v), e[:, 0]*np.sin(v)+e[:, 1]*np.cos(v)], 1); S.append(np.stack([r*np.cos(a)-e[:, 0]*np.sin(a), y+e[:, 1]-.0*t, r*np.sin(a)+e[:, 0]*np.cos(a)], 1))
    k = 7
    for u, v, m in ((0, k+1, mat), (k, 9, bout)): P, F = dehors(*loft(np.array(S[u:v]))); E.pose(P, F, m, piece=piece, angle=50)
def helico(h=.018):
    """Hélicoptère léger à cinq places : bulle vitrée, poutre de queue, patins, anticouple caréné."""
    E = Engin('helico'); E.pc = 'caisse'
    # fuselage : cabine ovoïde, capot moteur, départ de poutre
    sec = [(2.05, [(.55, .05), (.85, .10), (1.1, .05)]), (1.75, [(.42, .22), (.85, .42), (1.35, .22)]), (1.2, [(.38, .45), (.90, .70), (1.60, .42)]), (.4, [(.36, .55), (.95, .78), (1.75, .55)]), (-.6, [(.38, .55), (.95, .76), (1.75, .56)]), (-1.4, [(.52, .40), (1.05, .62), (1.70, .46)]), (-2.2, [(.85, .18), (1.20, .32), (1.55, .22)]), (-2.7, [(1.05, .10), (1.25, .17), (1.42, .12)])]
    haut = [(2.1, .95), (1.95, 1.15), (1.6, 1.52), (1.2, 1.74), (.7, 1.88), (0, 1.93), (-.8, 1.90), (-1.5, 1.78), (-2.2, 1.55), (-2.75, 1.42)]; bas = [(2.1, .70), (1.8, .50), (1.3, .40), (.4, .36), (-.6, .38), (-1.3, .52), (-2.0, .85), (-2.7, 1.08)]
    v = E.coque(sec, haut, bas, [(.4, 1.75), (.6, 1.98), (.85, 2.08), (1.1, 2.02), (1.4, 1.80)], -2.72, .12, h, rz=.10, lisse=(.05, .16)); f0 = E.dernier
    # vitrages : bulle avant, portes, custodes ; le tout en verre, montants laqués
    bulle_ = lambda P: np.maximum(np.maximum(.98-.18*(P[:, 2]-1.0)-P[:, 1]+.10*np.maximum(P[:, 0]-.4, 0), .84+.10*np.maximum(P[:, 0]-.35, 0)-P[:, 2]), np.maximum(P[:, 1]-1.80, .045-P[:, 0])); bas_b = lambda P: np.maximum.reduce([np.abs(P[:, 1]-.70-.12*(P[:, 2]-1.4))-.13, 1.18-P[:, 2], .07-P[:, 0], P[:, 0]-.52])
    p1 = Trace([(.70, .92), (.70, 1.52), (.48, 1.72), (-.16, 1.72), (-.16, .92)], .09); p2 = Trace([(-.36, .96), (-.36, 1.72), (-.95, 1.68), (-1.10, 1.20), (-1.02, .96)], .09); lat = lambda t: (lambda P: np.maximum(t(P[:, 2], P[:, 1]), .30-P[:, 0]))
    def verre(nom, f, option, mat='verre', bord=.022, piece='caisse'):
        v.coupe('peau', f, nom); g = lambda P: f(P)+bord; v.coupe(nom, g, nom+'v'); F = v.zone(nom+'v'); u, i = np.unique(F, return_inverse=True); E.pose(v.P[u]-v.N[u]*.003, i.reshape(-1, 3), mat, piece=piece, N=v.N[u], cotes='gd', verre=True, option=option, uv=np.stack([np.maximum(-g(v.P[u]), 0)+.0006, 0*u], 1)); v.Z[nom+'v'] = F[:0]; v.pose({nom: 'laque'}, piece=piece, prof={nom: .002})
    dp = Trace([(.80, .60), (.80, 1.40), (.62, 1.80), (-.24, 1.80), (-.24, .60)], .10); porte = lambda P: np.maximum(dp(P[:, 2], P[:, 1]), .30-P[:, 0]); dr = Trace([(-.27, .62), (-.27, 1.80), (-1.02, 1.76), (-1.20, 1.18), (-1.05, .66)], .10); porte2 = lambda P: np.maximum(dr(P[:, 2], P[:, 1]), .30-P[:, 0])
    verre('pb', bulle_, 'pare_brise'); verre('bb', bas_b, 'v1'); verre('va', lat(p1), 'av*', piece='porte_av*'); verre('vr', lat(p2), 'ar*', piece='porte_ar*')
    for n, f in (('porte_av*', porte), ('porte_ar*', porte2)): v.fente('peau', f, .005, .012); v.coupe('peau', f, n); v.pose({n: 'peinture'}, piece=n)
    v.coupe('peau', lambda P: np.maximum(P[:, 1]-.66-.10*np.maximum(-P[:, 2]-.9, 0)*3, P[:, 2]-9), 'ventre'); ou = Trace([(-1.15, 1.42), (-1.15, 1.60), (-1.75, 1.52), (-1.75, 1.36)], .04); v.coupe('peau', lat(ou), 'ouie'); v.pose({'peau': 'peinture', 'ventre': 'peinture', 'ouie': 'noir'}, prof={'ouie': .02}); v.P  # la livrée se peint dans le jeu
    # poutre, dérive carénée, stabilisateur
    A = np.array([(0, 1.26, -2.62), (0, 1.30, -3.6), (0, 1.36, -5.0)]); L = lisse_courbe(A, 5); E.tube(L, np.linspace(.160, .095, len(L)), 'peinture', 20)
    c = np.array([0, 1.52, -5.30]); fen = lambda P: np.hypot(P[:, 1]-c[1], P[:, 2]-c[2]); der = Trace([(-4.75, 1.22), (-4.95, 1.98), (-5.25, 2.42), (-5.62, 2.42), (-5.55, 1.95), (-5.80, 1.55), (-5.66, 1.12), (-5.40, .98), (-5.05, 1.02)], .06)
    d = E.volume(lambda P: smax(smax(smax(der(P[:, 2], P[:, 1]), np.abs(P[:, 0])-.075+.05*pas((P[:, 1]-1.95)/.4), .03), .345-fen(P), .012), P[:, 1]-9, .01), ((-.12, .9, -5.9), (.12, 2.5, -4.65)), .016, False); d.coupe('peau', lambda P: np.maximum(fen(P)-.365, .330-fen(P)), 'couronne'); d.pose({'peau': 'peinture', 'couronne': 'satin'}); E.tour([(-.03, 0), (-.03, .07), (.03, .07), (.03, 0)], c, c+[1, 0, 0], 'alu_noir', 18); [E.tube([c+[.0, .06*np.cos(a), .06*np.sin(a)], c+[0, .35*np.cos(a), .35*np.sin(a)]], .014, 'alu_noir', 6) for a in np.arange(3)*2*np.pi/3+.4]
    for k in range(10): a = k*np.pi/5; E.pose(*boite(0, 0, 0, .05, .24, .016, .004, 1, 1), 'alu', piece='mobile3') if False else None; q, g = boite(0, .21, 0, .055, .25, .012, .004, 1, 1); q = tourne(tourne(q, 'y', 28), 'x', np.degrees(a)); E.pose(q+c+[.035, 0, 0], g, 'alu', piece='mobile3')
    E.boite((0, 1.34, -4.35), (1.70, .030, .26), 'peinture', .014, div=2); [E.boite((s*.85, 1.42, -4.38), (.024, .36, .34), 'peinture', .010) for s in (1, -1)]
    # mât, tête et pales
    E.tour([(0, .20), (.06, .16), (.16, .085), (.34, .060), (.36, 0)], (0, 1.86, -.15), (0, 9, -.15), 'alu_noir', 24); y = 2.26
    with E.dans('mobile2'):
        E.tour([(-.05, 0), (-.05, .10), (.03, .12), (.07, .08), (.10, .04), (.10, 0)], (0, y, -.15), (0, y+1, -.15), 'alu_noir', 20)
        for k in range(3): a = k*2*np.pi/3+.35; e = np.array([np.cos(a), 0, np.sin(a)]); E.tube([(0, y, -.15), np.array([0, y, -.15])+e*.42], [.045, .035], 'satin', 10); n0 = len(E.V.piece('mobile2').P); _pale(E, a, .36, 4.60, .27, .018, 'mobile2', y+.01); [E.V.piece('mobile2').P.__setitem__(i, E.V.piece('mobile2').P[i]+np.array([0, 0, -.15])) for i in range(n0, len(E.V.piece('mobile2').P))]
    r_ = np.linspace(.5, 4.6, 5); a_ = np.linspace(0, 2*np.pi, 49)[:-1]; P = np.array([[r*np.cos(b), y+.012, r*np.sin(b)-.15] for r in r_ for b in a_]); F = np.array([q for i in range(4) for j in range(48) for q in ((i*48+j, i*48+(j+1) % 48, (i+1)*48+(j+1) % 48), (i*48+j, (i+1)*48+(j+1) % 48, (i+1)*48+j))]); E.pose(P, F, 'verre_flou', piece='mobile4', verre=True, uv=np.stack([np.full(len(P), .5), 0*P[:, 0]], 1)); E.V.articule('mobile4', (0, y, -.15), (0, 1, 0), 0)
    E.V.articule('mobile2', (0, y, -.15), (0, 1, 0), 6.283); E.V.articule('mobile3', c+[.035, 0, 0], (1, 0, 0), 6.283)
    # patins
    for s in (1, -1): E.tube([(s*1.0, .045, -1.35), (s*1.0, .045, -.2), (s*1.0, .045, 1.15), (s*1.0, .10, 1.45), (s*1.0, .22, 1.60)], .042, 'laque', 10, 4)
    for z in (.62, -.88): E.tube([(-1.0, .05, z), (-.86, .26, z), (-.45, .42, z), (0, .46, z), (.45, .42, z), (.86, .26, z), (1.0, .05, z)], .036, 'laque', 10, 4)
    [E.boite((s*.93, .30, .62), (.20, .025, .24), 'plastique', .008) for s in (1, -1)]
    # feux, phare, antennes, échappement
    E.boite((0, 2.45, -5.52), (.06, .05, .08), 'rouge', .02, feu='arriere'); E.boite((.80, .86, .1), (.05, .05, .09), 'rouge', .018, feu='arriere'); E.boite((-.80, .86, .1), (.05, .05, .09), 'led', .018, feu='jour'); E.feu_rond((0, .43, 1.50), .10, .06, jour=False, incl=-35); E.tour([(0, .075), (.30, .085), (.31, .07), (.10, .06), (.10, 0)], (.20, 1.70, -1.35), (.36, 1.82, -1.80), 'acier', 18); E.tube([(0, .38, -.3), (0, .22, -.42)], .008, 'laque', 6); E.boite((0, 1.98, .42), (.05, .10, .09), 'blanc', .02); E.boite((0, .345, -.95), (.10, .06, .10), 'laque', .02, feu='gyro_a', couleur=(.4, .02, .02))
    # cabine
    E.boite((0, .47, .12), (1.24, .05, 2.3), 'plastique', .02); E.coque([(1.62, [(.45, .30), (1.12, .34)]), (1.18, [(.45, .28), (1.18, .30)])], [(1.6, 1.10), (1.2, 1.20)], [(1.6, .48), (1.2, .48)], 1.60, 1.20, .05, h).pose({'peau': 'plastique'}); [E.cadre((x, 1.05, 1.195), (.11, 0, 0), (0, .075, 0), 'ecran', 'compteur') for x in (.14, -.14)]
    for x, z in ((.34, .35), (-.34, .35), (.42, -.72), (-.42, -.72), (0, -.72)): E.boite((x, .72, z), (.42, .14, .46), 'cuir', .05, n=3); E.boite((x, 1.12, z-.25), (.42, .74, .11), 'cuir', .045, (('x', 8),), 3); E.boite((x, .60, z), (.34, .16, .38), 'plastique', .02)
    for x in (.34, -.34): E.tube([(x, .52, .78), (x, .78, .70), (x, .98, .60)], .014, 'alu_noir', 8, 3); E.cyl((x, .95, .615), (x, 1.10, .555), .020, 'plastique', 10)
    for g, s in (('g', 1), ('d', -1)): E.V.articule('porte_av'+g, (s*.66, 1.2, .80), (0, 1, 0), -s*1.15); E.V.articule('porte_ar'+g, (s*.68, 1.2, -1.15), (0, 1, 0), s*1.15)
    V = E.V; V.R = .3; V.meta.update(rayonRoue=.3, empattement=2.4, voie=2.0, roues=[], helico=True, rotor=[0, y, -.15, 4.6], toit=[0, 1.95, .3]); E.fiche(dict(bassin=[-.34, .84, .32], dossier=8, posture='assis', mains=[[-.30, 1.06, .57], [-.54, .74, .42]], volant=[-.34, 1.05, .57], incl_volant=80, pieds=[[-.22, .52, 1.02], [-.46, .52, 1.02]], yeux=[-.34, 1.50, .38]), None, places={'avd': [.34, .84, .32], 'arg': [.42, .84, -.74], 'ard': [-.42, .84, -.74]})
    V.regl = dict(cibles=(17000, 1300, 3800, 800), cible_h=(46000, 3000), tourne=False); return V
def montgolfiere(h=None):
    """Montgolfière : enveloppe à fuseaux bicolores, nacelle d'osier, brûleur."""
    E = Engin('montgolfiere'); n = 24; Ha = 19.5; y0 = 4.6; t = np.linspace(0, 1, 34); prof = Courbe([(0, 1.15), (.10, 2.9), (.25, 5.3), (.42, 7.2), (.58, 8.0), (.72, 7.55), (.85, 5.7), (.94, 3.4), (1.0, .02)], .03)(t); y = y0+Ha*t
    a = np.linspace(0, 2*np.pi, n*4+1)[:-1]; m = len(a); gonfle = 1+.022*np.abs(np.sin(a*n/2)); P = np.array([[r*g*np.sin(b), yy, r*g*np.cos(b)] for yy, r in zip(y, prof) for b, g in zip(a, gonfle)]); F = []; M = []
    for i in range(len(y)-1):
        for j in range(m): A, B = i*m+j, i*m+(j+1) % m; F += [(A, B, B+m), (A, B+m, A+m)]; M += [(j//4+(1 if 12 < i < 17 else 0)) % 2]*2
    F, M = np.array(F), np.array(M); E.pose(P, F[M == 0], 'toile', angle=70); E.pose(P, F[M == 1], 'toile2', angle=70, option='toit')
    for k in range(8): b = 2*np.pi*k/8+.39; q = np.array([1.15*np.sin(b), y0, 1.15*np.cos(b)]); w = np.array([np.sign(q[0])*.62, 2.15, np.sign(q[2])*.52]); E.tube([w, q], .008, 'noir', 4)
    na = lambda P: smax(smax(np.abs(P[:, 0])-.70, np.abs(P[:, 2])-.58, .12), np.abs(P[:, 1]-.60)-.56, .03); c = E.volume(lambda P: smax(na(P), -smax(smax(np.abs(P[:, 0])-.64, np.abs(P[:, 2])-.52, .10), .12-P[:, 1], .03), .01), ((-.8, 0, -.7), (.8, 1.25, .7)), .02, False); c.pose({'peau': 'bois'}); L = np.array([(.70, 1.16, .40), (.52, 1.16, .58), (-.52, 1.16, .58), (-.70, 1.16, .40), (-.70, 1.16, -.40), (-.52, 1.16, -.58), (.52, 1.16, -.58), (.70, 1.16, -.40)]); E.tube(L, .042, 'cuir', 10, ferme=True); [E.tube(L*[1.004, 0, 1.006]+[0, yy, 0], .012, 'bois', 6, ferme=True, couleur=(.05, .028, .012)) for yy in np.linspace(.10, 1.04, 9)]
    [E.tube([(sx_*.62, 1.15, sz*.50), (sx_*.62, 2.15, sz*.52)], .020, 'cuir', 8) for sx_ in (1, -1) for sz in (1, -1)]; E.tube([(.62, 2.15, .52), (-.62, 2.15, .52), (-.62, 2.15, -.52), (.62, 2.15, -.52)], .018, 'satin', 8, ferme=True); [E.tour([(0, .05), (.05, .16), (.42, .20), (.43, .18), (.08, .10), (.08, 0)], (x, 2.12, 0), (x, 9, 0), 'satin', 20) for x in (.22, -.22)]; [E.cyl((x, .14, z), (x, .84, z), .14, 'alu', 16) for x, z in ((.50, .38), (-.50, .38))]
    V = E.V; V.R = .3; V.meta.update(rayonRoue=.3, empattement=1, voie=1, roues=[], ballon=True); E.fiche(dict(bassin=[0, 1.0, 0], dossier=0, posture='debout', mains=[[.20, 2.05, .05], [-.3, 1.2, .5]], volant=[0, 2.1, 0], incl_volant=0, pieds=[[.1, .13, 0], [-.1, .13, 0]], yeux=[0, 1.75, 0]), None, places={'avd': [.4, 1.0, -.2], 'arg': [-.4, 1.0, -.2]}); V.regl = dict(hero=False, cibles=(9000, 10, 2600, 700), tourne=False); return V
RECETTES = {'helico': helico, 'montgolfiere': montgolfiere}
if __name__ == '__main__':
    import sys, time
    n = sys.argv[1]; t = time.time(); V = RECETTES[n](); print('fait', round(time.time()-t, 1)); apercu(n, V, sys.argv[2] if len(sys.argv) > 2 else 'avant|arriere|profil|pres', teinte=eval(sys.argv[3]) if len(sys.argv) > 3 else (.36, .009, .012)); print(round(time.time()-t, 1), 's')
