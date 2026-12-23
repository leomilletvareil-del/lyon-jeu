"""Bus urbain de 12 m à plancher bas, modèle original (aucune source extérieure) : coque continue, vitrage affleurant, trois portes à droite, girouettes à LED."""
import numpy as np
from maillage import *
from pieces import *
from vehicule import *
from habitacle import quad
import habitacle as HB
LG, LA = 11.95, 2.55
def coque():
    """Tranches horizontales : plan arrondi, pare-brise incliné, toit bombé."""
    ys = np.r_[.30, .36, np.arange(.42, 2.80, .06), 2.80]; w = LA/2
    av = np.interp(ys, [.30, .36, .55, 1.05, 1.18, 2.62, 2.80], [5.93, 5.97, 5.985, 5.975, 5.955, 5.80, 5.74]); ar = np.interp(ys, [.30, .36, .6, 1.4, 2.6, 2.80], [5.90, 5.935, 5.955, 5.955, 5.93, 5.91]); lw = np.interp(ys, [.30, .36, .5, 1.2, 2.8], [w-.03, w-.008, w, w, w-.035])
    def plan(hw, zf, zr, y, k=1.0):
        rf, rr = .46*k, .24*k; o = []; s = np.linspace(-zr+rr, zf-rf-.10, 96); o += [(hw, z) for z in s]
        for a in np.linspace(0, np.pi/2, 13)[1:]: o.append((hw-rf+rf*np.cos(a), zf-rf-.10+rf*np.sin(a)))
        x = np.linspace(hw-rf, -hw+rf, 26)[1:]; o += [(u, zf-.10) for u in x]
        for a in np.linspace(np.pi/2, np.pi, 13)[1:]: o.append((-hw+rf+rf*np.cos(a), zf-rf-.10+rf*np.sin(a)))
        o += [(-hw, z) for z in s[::-1][1:]]
        for a in np.linspace(np.pi, 1.5*np.pi, 9)[1:]: o.append((-hw+rr+rr*np.cos(a), -zr+rr+rr*np.sin(a)))
        x = np.linspace(-hw+rr, hw-rr, 24)[1:]; o += [(u, -zr) for u in x]
        for a in np.linspace(1.5*np.pi, 2*np.pi, 9)[1:-1]: o.append((hw-rr+rr*np.cos(a), -zr+rr+rr*np.sin(a)))
        q = np.array(o); b = np.clip((q[:, 1]-zf+rf+.10)/rf, 0, 1); q[:, 1] += .10*b*(1-(q[:, 0]/hw)**2); return np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1)
    S = [plan(h, f, r, y) for y, h, f, r in zip(ys, lw, av, ar)]; r = .20; hw, f, z = lw[-1], av[-1], ar[-1]
    for a in np.linspace(0, np.pi/2, 9)[1:]: d = r*(1-np.cos(a)); S.append(plan(hw-d, f-d*1.3, z-d, 2.80+r*np.sin(a), 1-.6*d))
    b = S[-1]
    for k in (.85, .6, .3, 0): t = b.copy(); t[:, 0] *= k; t[:, 1] += .045*(1-k*k); S.append(t)
    return loft(np.array(S), False)
def bus():
    V = Vehicule('bus'); V.meta['longueur'] = 12.0; R, av, ar = .478, 3.24, -2.66; V.ech_roue = 1.45; V.roues_en(1.10, av, ar, R, .292, .285, 'tole', voie_ar=1.07); cote = lambda p, s: p[:, 0]*s > .9
    P, F = coque(); F = F[:, ::-1]; P, N, F, _ = normales(P, F, angle=50); C, G = V.caisse, V.vitres
    if (N[:, 1]*(P[:, 1] > 2.9)).sum() < 0: F = F[:, ::-1]; N = -N
    hors = lambda p, d, m: np.where(m, d, 1.0)
    # passages de roue
    for z in (av, ar): P, N, _, F = decoupe(P, N, F, lambda p, z=z: hors(p, np.hypot(p[:, 2]-z, p[:, 1]-R)-.585, np.abs(p[:, 0]) > .8))
    # zones : (fonction, action)
    def zone(f, fait):
        nonlocal P, N, F
        P, N, D, F = decoupe(P, N, F, f); fait(P, N, D)
    enfonce = lambda d, mat, lot=None, feu='rien': (lambda P_, N_, D: (lot or C).ajoute(P_ - N_*d, D, mat, feu, N=N_))
    # portes, à droite (x négatif) : cadre noir, deux vantaux vitrés
    portes = [(4.02, 5.22), (-.98, .32), (-4.72, -3.62)]
    for a, b in portes:
        zone(lambda p, a=a, b=b: hors(p, arrondi(p[:, 2], p[:, 1], a, b, .36, 2.58, .05), cote(p, -1)), lambda P_, N_, D: None); m = (a+b)/2; z = np.linspace(a, b, 25); y = np.linspace(.36, 2.58, 31); xx = -(np.interp(y, [.36, .5, 1.2, 2.8], [LA/2-.008, LA/2, LA/2, LA/2-.035])-.022)
        X = np.stack([np.repeat(xx[:, None], 25, 1), np.repeat(y[:, None], 25, 1), np.repeat(z[None], 31, 0)], 2); Q, H = HB.grille(X); Q, M, H, _ = normales(Q, H, angle=60)
        if M[:, 0].mean() > 0: H = H[:, ::-1]; M = -M
        for u0, u1 in ((a+.045, m-.03), (m+.03, b-.045)): Q, M, D, H = decoupe(Q, M, H, lambda p, u0=u0, u1=u1: arrondi(p[:, 2], p[:, 1], u0, u1, .47, 2.50, .07)); G.ajoute(Q, D, 'verre', N=M)
        C.ajoute(Q, H, 'plastique', N=M)
        for u in (m-.055, m+.055): T, Z = tube([(-(LA/2)+.05, .95, u), (-(LA/2)+.05, 1.75, u)], .013, 8); C.ajoute(T, Z, 'plastique', couleur=(.55, .36, .01))
        for u in (a, b): T, Z = boite(-(LA/2)+.10, 1.47, u, .16, 2.24, .02, .004, 1, 1); C.ajoute(T, Z, 'plastique')
        T, Z = boite(-(LA/2)+.30, .345, m, .62, .03, b-a, .005, 1, 1); C.ajoute(T, Z, 'plastique', couleur=(.45, .30, .01))
    # vitrage latéral : bandeau noir affleurant, glaces entre montants
    dr = [(-5.45, -4.84), (-3.50, -1.10), (.44, 3.90)]; ga = [(-5.45, -4.05), (-3.98, -2.55), (-2.48, -1.05), (-.98, .45), (.52, 1.95), (2.02, 3.45), (3.55, 5.02)]
    for s, bandes in ((-1, [((-5.52, -4.78), dr[:1]), ((-3.56, -1.04), [(-3.50, -2.33), (-2.27, -1.10)]), ((.38, 3.96), [(.44, 1.58), (1.64, 2.76), (2.82, 3.90)])]), (1, [((-5.52, 5.10), ga)])):
        for (z0, z1), gl in bandes:
            P, N, D, F = decoupe(P, N, F, lambda p: hors(p, arrondi(p[:, 2], p[:, 1], z0, z1, 1.18, 2.60, .06), cote(p, s))); Q, M = P - N*.004, N
            for u0, u1 in gl: Q, M, E, D = decoupe(Q, M, D, lambda p, u0=u0, u1=u1: arrondi(p[:, 2], p[:, 1], u0, u1, 1.24, 2.54, .05)); G.ajoute(Q, E, 'verre', N=M)
            C.ajoute(Q, D, 'laque', N=M)
            for u0, u1 in gl:  # vasistas
                if u1-u0 > .9: T, Z = boite(s*(LA/2-.012), 2.20, (u0+u1)/2, .012, .022, u1-u0-.02, .003, 1, 1); C.ajoute(T, Z, 'plastique')
    # face avant : grand masque noir, pare-brise, girouette derrière la glace
    face = lambda p: p[:, 2] > 5.05
    P, N, D, F = decoupe(P, N, F, lambda p: hors(p, np.maximum(np.maximum(1.02-.10*(1-np.abs(p[:, 0]/1.25)**2)-p[:, 1], p[:, 1]-2.86), 5.30+.22*(p[:, 1]-1.0)-p[:, 2]), face(p))); Q, M = P - N*.004, N
    Q, M, E, D = decoupe(Q, M, D, lambda p: np.where(face(p), arrondi(p[:, 0]*(1+.0*p[:, 1]), p[:, 1], -1.10, 1.10, 1.16, 2.50, .10), 1.0)); G.ajoute(Q, E, 'verre', N=M)
    Q, M, E, D = decoupe(Q, M, D, lambda p: np.where(face(p), arrondi(p[:, 0], p[:, 1], -1.02, 1.02, 2.56, 2.83, .03), 1.0)); G.ajoute(Q, E, 'verre_clair', N=M); C.ajoute(Q, D, 'laque', N=M)
    # lunette arrière et grille moteur
    dos = lambda p: p[:, 2] < -5.6
    for (x0, x1, y0, y1, r, mat, lot, d) in ((-1.02, 1.02, 1.72, 2.52, .08, 'verre_teinte', G, .004), (-.80, .80, .62, 1.36, .04, 'plastique', C, .02)): P, N, D, F = decoupe(P, N, F, lambda p: np.where(dos(p), arrondi(p[:, 0], p[:, 1], x0, x1, y0, y1, r), 1.0)); lot.ajoute(P-N*d, D, mat, N=N)
    for y in np.arange(.68, 1.34, .055): T, Z = boite(0, y, -5.95, 1.52, .016, .018, .003, 1, 1); C.ajoute(tourne(T-[0, y, -5.95], 'x', 25)+[0, y, -5.952], Z, 'plastique')
    # livrée : arrière rouge en biais, filet gris, bas de caisse sombre
    P, N, D, F = decoupe(P, N, F, lambda p: p[:, 1]-.40); C.ajoute(P, D, 'plastique', N=N)
    P, N, D, F = decoupe(P, N, F, lambda p: np.where(p[:, 1] > 2.88, 1.0, p[:, 2]+1.55+1.05*(p[:, 1]-.4)-.25*np.sin(np.clip(p[:, 1]-.4, 0, 2.5)*1.25))); C.ajoute(P, D, 'rouge_laque', N=N)
    P, N, D, F = decoupe(P, N, F, lambda p: np.where(p[:, 1] > 2.88, 1.0, p[:, 2]+1.35+1.05*(p[:, 1]-.4)-.25*np.sin(np.clip(p[:, 1]-.4, 0, 2.5)*1.25))); C.ajoute(P, D, 'plastique_clair', N=N)
    P, N, D, F = decoupe(P, N, F, lambda p: np.where((p[:, 2] > 4.6) & (p[:, 1] < 1.0), np.maximum(p[:, 1]-.62, .1-p[:, 1]), 1.0)); C.ajoute(P, D, 'rouge_laque', N=N); C.ajoute(P, F, 'peinture', N=N)
    # joints de tôle verticaux et baguette
    for s in (1, -1):
        for z in (-4.75, -3.55, -1.65, -1.0, .35, 1.7, 2.45, 3.98): T, Z = boite(s*(LA/2-.0035), .78, z, .008, .74, .008, .001, 0 if 0 else 1, 1); C.ajoute(T, Z, 'noir')
    # projecteurs, feux de jour, clignotants
    Rc = Rayons(*(lambda a, b: (a, b))(*coque()))
    def sur(x, y, sens): r = Rc.sc.run(np.array([[x, y, sens*7]], 'f4'), np.array([[0, 0, -sens]], 'f4'), query='DISTANCE')[0]; return sens*(7-r)
    for s in (1, -1):
        z = sur(s*.88, .76, 1); T, Z = boite(s*.88, .76, z-.035, .50, .20, .10, .05, 4, 1); C.ajoute(T, Z, 'laque')
        for dx, f in ((.13, 'croisement'), (-.03, 'route')):
            x = s*(.88+dx); zz = sur(x, .76, 1); D_ = max(zz, z-.045)+.018; a, b = revolution([(-.02, .074), (.004, .072), (-.002, .062)], 28); C.ajoute(np.stack([a[:, 1], a[:, 2], a[:, 0]], 1)+[x, .76, D_], b, 'satin'); a, b = revolution([(-.004, .062), (.006, .045), (.010, .0005)], 28); C.ajoute(np.stack([a[:, 1], a[:, 2], a[:, 0]], 1)+[x, .76, D_], b, 'led', f)
        xs = np.linspace(.66, 1.10, 9); C.ajoute(*tube([(s*x, .885, sur(s*x, .885, 1)+.004) for x in xs], .009, 6), 'led', 'jour'); C.ajoute(*tube([(s*x, .640, sur(s*x, .640, 1)+.004) for x in xs], .010, 6), 'orange', 'clign_g' if s > 0 else 'clign_d')
        zb = sur(s*1.03, 1.2, -1)
        for y, mat, f, h in ((1.50, 'rouge', 'arriere', .13), (1.35, 'rouge', 'stop', .10), (1.225, 'orange', 'clign_g' if s > 0 else 'clign_d', .10), (1.10, 'blanc', 'recul', .10)): T, Z = boite(s*1.03, y, zb+.004, .13, h, .035, .012, 3, 1); C.ajoute(T, Z, mat, f)
        T, Z = boite(s*1.03, .50, sur(s*1.0, .50, -1), .12, .05, .02, .006, 1, 1); C.ajoute(T, Z, 'rouge')
        for z in (4.6, 2.2, -.3, -4.9): T, Z = boite(s*(LA/2), .62, z, .012, .035, .09, .004, 1, 1); C.ajoute(T, Z, 'orange')
    # rétroviseurs tombants
    for s in (1, -1):
        b0 = np.array([s*1.12, 2.72, 5.52]); C.ajoute(*tube(lisse_courbe([b0, b0+[s*.16, .03, .20], b0+[s*.24, -.06, .30], b0+[s*.25, -.20, .30]], 5), .022, 10), 'laque'); T, Z = boite(*(b0+[s*.25, -.43, .29]), .20, .46, .11, .05, 4, 1); C.ajoute(T, Z, 'laque'); T, Z = boite(*(b0+[s*.25, -.43, .232]), .165, .42, .006, .002, 1, 1); C.ajoute(T, Z, 'miroir')
    # essuie-glaces
    for s in (1, -1): y0 = 1.13; q = [(s*.35+k*.62*1.0-.31, y0+.02+.05*k, sur(s*.35+k*.62-.31, y0+.02+.05*k, 1)+.022) for k in np.linspace(0, 1, 6)]; C.ajoute(*tube(q, .009, 6), 'noir')
    # girouettes
    def girouette(c, u, v): T, Z, uv = quad(c, u, v, (0, 0, 1, 1)); C.ajoute(T, Z, 'ecran', 'girouette', uv=uv)
    zg = sur(0, 2.70, 1)-.12; girouette((0, 2.695, zg), (.98, 0, 0), (0, .112, -.012)); T, Z = boite(0, 2.695, zg-.06, 2.1, .27, .09, .01, 1, 1); C.ajoute(T, Z, 'noir')
    girouette((-(LA/2)+.035, 2.36, 3.30), (0, 0, .50), (0, .085, 0)); T, Z = boite(-(LA/2)+.10, 2.36, 3.30, .10, .20, 1.06, .01, 1, 1); C.ajoute(T, Z, 'noir')
    zr = sur(0, 2.62, -1); girouette((0, 2.665, zr-.012), (-.55, 0, 0), (0, .075, .0)); T, Z = boite(0, 2.665, zr+.03, 1.18, .19, .075, .012, 2, 1); C.ajoute(T, Z, 'laque')
    # toit : climatisation, trappes, batteries carénées
    for z, l, h, w in ((3.4, 2.3, .22, 1.75), (-1.2, 3.0, .24, 1.85), (-4.5, 1.6, .18, 1.6)): T, Z = boite(0, 3.0+h/2, z, w, h, l, .09, 4, 1); C.ajoute(T, Z, 'peinture'); [C.ajoute(*boite(sx*(w/2-.004), 3.0+h*.52, z, .014, h*.42, l*.72, .004, 1, 1), 'plastique') for sx in (1, -1)]
    T, Z = boite(0, 3.05, 1.35, .75, .06, .75, .03, 3, 1); C.ajoute(T, Z, 'plastique_clair')
    V.plaque((0, .52, 5.98), 1, cale=Rc); V.plaque((0, .50, -5.95), -1, cale=Rc)
    # habitacle : plancher, plafond lumineux, sièges, barres, poste de conduite
    I = Lot(); T, Z = quad((0, .335, 0), (1.22, 0, 0), (0, 0, -5.85))[:2]; I.ajoute(T, Z, 'plastique', couleur=(.09, .09, .10)); T, Z = quad((0, 2.78, 0), (1.20, 0, 0), (0, 0, 5.75))[:2]; I.ajoute(T, Z, 'ciel', couleur=(.45, .45, .44))
    for s in (1, -1):
        T, Z = quad((s*.80, 2.70, -.4), (.07, 0, 0), (0, 0, 5.1))[:2]; I.ajoute(T, Z, 'blanc', 'plafond'); X = np.array([[[s*1.235, y, z] for y in np.linspace(.34, 1.20, 9)] for z in np.linspace(-5.8, 5.0, 60)]); T, Z = HB.grille(X, inverse=(s > 0)); T, M, Z, _ = normales(T, Z, angle=60);
        for z in (av, ar): T, M, _, Z = decoupe(T, M, Z, lambda p, z=z: np.hypot(p[:, 2]-z, p[:, 1]-R)-.60)
        I.ajoute(T, Z, 'ciel', couleur=(.32, .32, .33), N=M)
        for z in (av, ar): T, Z = boite(s*.735, .68, z, .33, .72, 1.28, .08, 2, 1); I.ajoute(T, Z, 'ciel', couleur=(.25, .25, .26))
    T, Z = boite(0, 1.0, -5.55, 2.4, 1.34, .55, .04, 1, 1); I.ajoute(T, Z, 'ciel', couleur=(.28, .28, .29))
    def siege(x, z, y=.36, face=1): 
        a, b = boite(0, .44, 0, .43, .06, .42, .025, 2, 1); c, d = boite(0, .74, -.20*face, .43, .56, .055, .025, 2, 1); e, f = boite(0, .20, 0, .06, .40, .06, .01, 1, 1)
        for p, q, mt, co in ((a, b, 'tissu', (.20, .012, .02)), (c, d, 'tissu', (.20, .012, .02)), (e, f, 'plastique', None)): I.ajoute(p+[x, y, z], q, mt, couleur=co)
    for x, z in [(s*x, z) for z in (1.6, .75) for s in (1,) for x in (.98, .53)] + [(-x, 2.0) for x in (.98, .53)] + [(s*x, z) for z in (-1.6,) for s in (1, -1) for x in (.98, .53)] + [(.98, -.4), (.53, -.4)]: siege(x, z)
    for x, z in [(s*x, z) for z in (-2.45, -3.30, -4.15) for s in (1, -1) for x in (.98, .53) if not (s < 0 and z < -3.4)] + [(x, -5.05) for x in (-.92, -.46, 0, .46, .92)]: siege(x, z, .62 if z > -5 else .66)
    J = (.60, .40, .01)
    for x, z in ((.32, 3.0), (-.32, 3.0), (.32, 1.15), (-.32, .45), (-.95, .45), (-.95, -1.12), (.32, -1.1), (-.32, -2.0), (.32, -2.9), (-.32, -3.5), (.32, -4.5)): I.ajoute(*tube([(x, .34, z), (x, 2.76, z)], .017, 8), 'plastique', couleur=J)
    for s in (1, -1): I.ajoute(*tube([(s*.32, 2.12, -4.6), (s*.32, 2.12, 3.1)], .016, 8), 'plastique', couleur=J); [I.ajoute(*boite(s*.32, 1.98, z, .035, .20, .10, .015, 2, 1), 'plastique') for z in np.arange(-4.2, 3.0, .75)]
    # poste de conduite
    T, Z = boite(.60, 1.02, 5.40, 1.15, .34, .52, .08, 3, 1); I.ajoute(T, Z, 'plastique'); T, Z = boite(-.55, .88, 5.45, 1.10, .22, .40, .06, 2, 1); I.ajoute(T, Z, 'plastique'); T, Z, uv = quad((.62, 1.235, 5.27), (-.19, 0, 0), (0, .055, .05), HB.ATLAS['compteur']); I.ajoute(T, Z, 'ecran', 'compteur', uv=uv)
    M_ = M4(.62, 1.24, 5.02) @ M4(rx=62) @ M4(ry=180); a = HB.volant(1, False); I.verse(a, M_ @ np.diag([1.28, 1.28, 1.28, 1])); I.verse(HB.siege(False, 1), M4(.62, .98, 4.46)); T, Z = boite(.62, .60, 4.50, .40, .56, .40, .04, 1, 1); I.ajoute(T, Z, 'plastique')
    T, Z = boite(.58, 1.02, 4.02, 1.16, 1.36, .04, .015, 1, 1); I.ajoute(T, Z, 'ciel', couleur=(.22, .22, .23)); T, Z = boite(.02, 1.15, 4.55, .03, .95, .95, .012, 1, 1); I.ajoute(T, Z, 'ciel', couleur=(.22, .22, .23))
    V.interieur2 = I; C.verse(HB.passages(V.rp, V.R+.05, V.W, 3, x_int=.60)); T, Z = boite(0, .33, 0, 2.38, .05, 11.4, .02, 1, 1); C.ajoute(T[:, :], Z, 'dessous')
    main = lambda t: (M_ @ np.array([.231*np.sin(np.radians(t)), .231*np.cos(np.radians(t)), 0, 1]))[:3].round(3).tolist()
    V.meta['conducteur'] = dict(bassin=[.62, 1.0, 4.46], dossier=16, mains=[main(-65), main(65)], volant=[.62, 1.24, 5.02], incl_volant=62, pieds=[[.70, .62, 5.12], [.54, .62, 5.12]], yeux=[.62, 1.72, 4.48]); V.reglages = dict(hero=False, cibles=(15000, 3600, 420), opts=dict(cible_int=5200, cible_v=1100)); return V
