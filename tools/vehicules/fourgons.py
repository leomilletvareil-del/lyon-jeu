"""Recettes des fourgons : une même caisse haute déclinée en utilitaire et en fourgon de secours (police, ambulance, pompiers : la livrée vient du jeu), et la camionnette de marché."""
from autos import *
def _corps(L, H, emp, paf, R, larg=.235, l=2.05, yb=1.30, dz=0.0, **k):
    zf, zr = L/2, -L/2; b = H-2.515
    C = gabarit(L, l, emp, paf, R, larg=larg, yb=yb, dessous=.235, jeu=.050, profil=[(zf, .93), (zf-.13, 1.03), (zf-.38, 1.125), (zf-.68, 1.215), (zf-.90, 1.275), (zf-1.3, 1.30), (zr, 1.30)], bombe=[(zf, .10), (zf-.5, .075), (zf-1.0, .04), (0, .01), (zr, .01)],
        pb=(zf-.80, 1.265, zf-1.60, 2.30+b), lu=(zr-.0, 1.2, zr+.045, 2.42+b), toit=[(zf-1.45, 2.20+b), (zf-1.62, 2.325+b), (zf-2.0, 2.43+b), (zf-2.5, 2.485+b), (0, 2.51+b), (-1.4, 2.515+b), (zr+.4, 2.50+b), (zr, 2.475+b)], bombe_toit=.050, epaule=.012, vitre=(.050, .028), g_pb=.24, g_lu=.03, courbe_pb=.03,
        plan=[(zf, .84), (zf-.25, .925), (zf-.80, .985), (zf-1.4, 1.0), (zr+.4, 1.0), (zr, .985)], nez=[(.20, -.13), (.32, -.035), (.46, 0), (.66, -.002), (.80, -.018), (.92, -.055), (1.02, -.12), (1.12, -.22)], poupe=[(.25, -.10), (.36, -.012), (.46, 0), (.62, 0), (.70, -.045), (1.35, -.045)], fuite_av=[(0, 0), (.4, .022), (.65, .10), (.85, .235), (.95, .34)], fuite_ar=[(0, 0), (.6, .003), (.85, .020), (.95, .055)],
        sections=([(.20, -.050), (.32, -.012), (.55, 0), (1.0, -.004), (1.3, -.012)], [(.20, -.050), (.32, -.014), (.55, 0), (1.0, 0), (1.3, -.010)], [(.20, -.050), (.32, -.014), (.55, 0), (1.0, 0), (1.3, -.010)]), **k)
    C.k_ep = .06; C.k_av = lambda y: .16; C.k_ar = lambda y: .07; C.k_bas = .04; C.k_union = lambda z: .02+.05*pas((z-zf+1.3)/.5); C.k_pav, C.k_mont, C.k_front, C.k_lun, C.k_becq = .16, .055, .12, .06, .07; C.flare = .018
    return C
def _face(A, C, y_cal=(.66, .86), noir=True):
    """Face avant : grand bouclier noir, calandre haute, optiques remontant sur l'aile."""
    a, b = y_cal; A.creux('ca', 1, [(0, a), (0, b), (.47, b), (.44, a)], .02, .03, 'plastique', 'noir', uv=True, feu='calandre', cadre='noir', r_cadre=.006)
    A.optique('oa', 1, [(.535, .775), (.525, .885), (.66, .940), (.84, .995), (.925, 1.005), (.925, .930), (.84, .835), (.70, .775)], .025, .075, borne=False); A.lame(1, [(.555, .872), (.68, .924), (.90, .982)], .012, .0065, borne=False); A.projecteur(.640, .842, .036, .042); A.projecteur(.760, .870, .036, .036, 'route'); A.lame(1, [(.845, .925), (.895, .950)], .016, .012, 'orange', 'clign_*', borne=False)
    if noir: A.p.coupe('peau', lambda P: np.maximum(P[:, 1]-(.665+.05*pas((P[:, 0]-.5)/.4)), C.av+.42-P[:, 2]), 'bouc')
    A.creux('pa', 1, [(0, .33), (0, .50), (.52, .50), (.60, .44), (.56, .34)], .025, .045, 'plastique', 'plastique', uv=True, feu='calandre', piece='pc_av', noms=('bouc',) if noir else ('peau',))
    for u, y in ((.78, .42),): A.projecteur(u, y, .012, .036, 'rien', piece='pc_av')
def fourgon(h=.010, genre='utilitaire'):
    """Grand fourgon tôlé : portes avant, porte coulissante, deux battants arrière."""
    sec = genre != 'utilitaire'; L, H = (5.62, 2.62) if sec else (5.40, 2.44); emp = 3.60 if sec else 3.42; C = _corps(L, H, emp, .955, .345); zf, zr = C.zf, C.zr; k = ligne
    C.creuses = [(k((zf-2.4, 1.02), (zr+.2, 1.02)), k((zf-2.35, 0), (zf-2.6, .014), (zr+.35, .014), (zr+.12, 0)), .16), (k((zf-2.4, .52), (zr+.2, .52)), k((zf-1.0, 0), (zf-1.3, .012), (zr+1.7, .012), (zr+1.45, 0)), .06)]; C.plis = [(k((zf-.2, .98), (zf-1.0, 1.10), (zr, 1.12)), k((zf-.2, 0), (zf-.6, .10), (zf-1.2, .06), (zr, .02)), .02)]
    V = Vehicule('fourgon_secours' if sec else 'utilitaire'); V.roues_en(C.voie, C.av, C.ar, C.R, .213, .225, 'tole' if not sec else 'utilitaire', etrier='acier'); A = Auto(C, V, bornes(C, H+.08), h, .60, .62)
    A.pare_brise(pb_auto(C, 1.285, 2.245+H-2.515, .085), .07, .05); za = z_montant(C, np.array([1.40, 2.1])); zp0, zp1 = zf-1.32, zf-2.36
    f = [(float(z_montant(C, 1.36)[0])-.10, 1.36), (zp1+.10, 1.36), (zp1+.10, 2.09), (float(z_montant(C, 2.10)[0])-.10, 2.09)]; f = f[:1]+[(f[0][0]*.6+f[1][0]*.4, 1.36)]+f[1:]
    A.lateral(f, [(float(f[0][0])-.27, float(f[0][0])-.27, .014, False)], .05, .020, pieces=('porte_av*',), noms=('av*',), verres=('verre',), zmax=zf); _face(A, C)
    # vitres arrière et latérales
    for x0, x1 in ((.085, .80),):
        q = Trace([(x0, 1.38), (x0, 1.98), (x1-.02, 1.98), (x1, 1.38)], .05); f2 = lambda P: np.maximum(q(P[:, 0], P[:, 1]), P[:, 2]-zr-.35); A.p.coupe('peau', f2, 'lu'); A.paroi('peau', f2, 0, .012, 'noir', 'battant_*'); g2 = Trace([(x0+.02, 1.40), (x0+.02, 1.96), (x1-.04, 1.96), (x1-.02, 1.40)], .035); A.p.coupe('lu', lambda P: g2(P[:, 0], P[:, 1]), 'lu_v'); A.zone('lu', 'laque', piece='battant_*', prof=.003); A.zone('lu_v', 'verre_teinte' if not sec else 'verre_depoli', piece='battant_*', prof=.003, verre=True, option='v*' if False else 'lunette', uv=lambda P: np.stack([np.maximum(-g2(P[:, 0], P[:, 1]), 0)+.0006, 0*P[:, 0]], 1))
    if sec:
        q3 = [(zp1-.24, 1.40), (zp1-.24, 2.06), (zp1-1.12, 2.06), (zp1-1.12, 1.40)]; t3 = Trace(q3, .06); f3 = lambda P: np.maximum(t3(P[:, 2], P[:, 1]), .4-P[:, 0]); A.p.coupe('peau', f3, 'vl'); A.paroi('peau', f3, 0, .012, 'noir', 'porte_ar*'); g3 = Trace([(zp1-.262, 1.422), (zp1-.262, 2.038), (zp1-1.098, 2.038), (zp1-1.098, 1.422)], .045); A.p.coupe('vl', lambda P: g3(P[:, 2], P[:, 1]), 'vl_v'); A.zone('vl', 'laque', piece='porte_ar*', prof=.003); A.zone('vl_v', 'verre_depoli', piece='porte_ar*', prof=.003, verre=True, option='ar*', uv=lambda P: np.stack([np.maximum(-g3(P[:, 2], P[:, 1]), 0)+.0006, 0*P[:, 0]], 1))
    # feux arrière verticaux, bouclier, seuil
    A.optique('or', -1, [(.905, .78), (.905, 1.30), (1.07, 1.30), (1.07, .78)], .02, .05, verre='verre_rouge', feu='arriere', lim=1.0, borne=False); A.lame(-1, [(.985, 1.20), (.985, 1.27)], .014, .026, 'orange', 'clign_*', borne=False); A.lame(-1, [(.985, 1.00), (.985, 1.13)], .014, .026, 'rouge', 'arriere', borne=False); A.lame(-1, [(.985, .84), (.985, .92)], .014, .024, 'blanc', 'recul', borne=False)
    A.p.coupe('peau', lambda P: np.maximum(P[:, 1]-.665, P[:, 2]-(C.ar-.52)), 'boucr'); A.p.coupe('peau', lambda P: np.maximum(P[:, 1]-(.385), np.abs(P[:, 2]-(C.av+C.ar)/2)-(C.av-C.ar)/2+.42), 'bas'); A.zone('bas', 'plastique')
    za2 = zf-.115; A.capot([(0, zf-.10), (.40, zf-.125), (.62, zf-.215), (.80, zf-.45), (.86, zf-.76), (.70, zf-.80), (0, zf-.745)], .06)
    A.porte('porte_av*', [(zp0+.17, 1.32), (zp0+.17, .70), (zp0+.10, .52), (zp0-.02, .395), (zp1, .395), (zp1, 2.20), (zf-1.80, 2.20), (float(z_montant(C, 1.95)[0])-.055, 1.95), (float(z_montant(C, 1.40)[0])-.055, 1.40)], .05)
    A.porte('porte_ar*', [(zp1-.05, .400), (zp1-.05, 2.22), (zp1-1.30, 2.22), (zp1-1.30, .400)], .06)
    r = Trace([(.0035, .700), (.0035, 2.30+H-2.515-.02), (.895, 2.30+H-2.515-.02), (.895, .700)], .02); A.ouvrant('battant_*', lambda P: np.maximum(r(P[:, 0], P[:, 1]), P[:, 2]-zr-.30)); A.p.coupe('peau', lambda P: np.maximum.reduce([np.abs(P[:, 0])-.0036, P[:, 2]-zr-.3, .69-P[:, 1]]), 'fente'); A.zone('fente', 'noir', prof=.006)
    for n in ('porte_av*', 'porte_ar*', 'capot', 'battant_*'):
        if n in A.p.Z: A.zone(n, 'peinture', piece=n)
    A.p.Z.setdefault('bouc', A.p.zone('peau')[:0]); A.zone('bouc', 'plastique', piece='pc_av'); A.zone('boucr', 'plastique', piece='pc_ar'); A.finit(); A.y_pb0, A.y_pb1 = 1.30, 2.18
    A.plaque(1, .585, piece='pc_av'); A.plaque(-1, .555, piece='pc_ar'); A.embleme(1, .965, 1.25, 1); A.equipe(antenne=False, camera=False, radars=(None, .56), ess=False); A.essuie([(.62, -.18, 1.27, 1.40), (-.10, -.78, 1.27, 1.42)])
    A.retro(zp0-.03, 1.42, 1.55, 'plastique', 'plastique'); s_ = A.cote(np.linspace(zp1-.10, zr+.35, 12), np.full(12, 1.22), -.004); A.tube(s_, .010, 'plastique', n=6)  # rail de la porte coulissante
    if not sec: A.filet([(zf-1.0, zp0+.185, 'caisse'), (zp0+.155, zp1+.012, 'porte_av*'), (zp1-.062, zp1-1.288, 'porte_ar*'), (zp1-1.312, zr+.10, 'caisse')], .72, .006, .024, 'plastique', 8)
    A.poignee(zp1+.17, 1.10, 'porte_av*', .19, .036, 'plastique'); A.poignee(zp1-.19, 1.10, 'porte_ar*', .19, .036, 'plastique'); A.boite((.075, 1.12, zr-.012), (.042, .20, .030), 'plastique', .010, piece='battant_*')
    for y in (.95, 1.75): A.boite((.935, y, zr+.016), (.055, .055, .034), 'peinture', .010)
    A.boite((0, .455, zr-.015), (1.30, .045, .16), 'plastique', .012, seul=True, piece='pc_ar')
    # galerie de toit : échelle et tubes, en option
    zt = np.array([zf-2.35, -.35, zr+.35]); [A.tube([(x, float(C.Rf(np.array([.7]), np.array([z]))[0])+.02, z) for x in ()], .01, 'alu') if False else None for z in zt]; yt = float(C.to(np.array([0.]))[0])
    for z in zt: A.tube([(-.86, yt-.02, z), (-.86, yt+.11, z), (.86, yt+.11, z), (.86, yt-.02, z)], .016, 'alu', n=8, seul=True, option='galerie')
    for x in (.80, .30, -.30, -.80): A.tube([(x, yt+.135, zt[0]+.08), (x, yt+.135, zt[2]-.08)], .014, 'alu', n=8, seul=True, option='galerie')
    for x in (.18, -.16): A.tube([(x, yt+.175, zt[0]-.10), (x, yt+.175, zt[2]+.02)], .022, 'alu', n=6, seul=True, option='galerie')
    for z in np.linspace(zt[0]-.2, zt[2]+.1, 11): A.tube([(.18, yt+.175, z), (-.16, yt+.175, z)], .013, 'alu', n=6, seul=True, option='galerie')
    if sec: # feux bleus aux quatre coins, enseigne, marchepied, projecteurs de côté
        for z, s in ((zf-1.92, 1), (zr+.17, -1)):
            for x, f in ((.66, 'gyro_a'), (-.66, 'gyro_b')): y = float(C.Rf(np.array([abs(x)]), np.array([z]))[0]); A.boite((x, y+.055, z), (.46, .095, .20), 'laque', .035, seul=True, feu=f, couleur=(.01, .04, .55), n=3); A.boite((x, y+.004, z), (.50, .035, .24), 'plastique', .012, seul=True)
        for z in (zp1-.7, zr+.75): A.boite((float(A.cote(z, 2.26)[0][0])+.002, 2.27, z), (.030, .075, .16), 'laque', .010, feu='gyro_a', couleur=(.01, .04, .55))
        for x in (.44, -.44): A.boite((x, .80, zf-.045), (.11, .035, .03), 'laque', .010, seul=True, feu='gyro_b' if x > 0 else 'gyro_a', couleur=(.01, .04, .55))
        A.boite((1.0, .36, zp1-.68), (.16, .035, 1.15), 'alu', .012)
    # habitacle : trois places devant, cloison ; cellule arrière
    y0 = .62; A.portes_z = {'porte_av': (zp1+.03, zp0+.10)}; A.interieur(dict(yb=1.29, zp=zf-1.02, z_pb=zf-.86, yt=1.30, demi=C.d-.13, xc=.46, sol=.58, hanche=(.46, .98, zf-2.02), volant=(1.36, zf-1.55), incl_volant=42, z_ar=zp1-.02, ref_toit=1.0, ceinture=1.30, banquette=None, dos_ar=(zp1+.01, 1.35), retro=None, z_toit=(zp1+.05, zf-1.75), l_toit=.75, dossier=12), moteur=False)
    P = np.array([[x, y, z] for x in (-.90, .90) for y in (y0, 2.30+H-2.515) for z in (zr+.10, zp1-.06)], float); F = np.array([(0, 4, 5), (0, 5, 1), (0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (1, 5, 7), (1, 7, 3), (2, 7, 6), (2, 3, 7)]); fl = 'plastique_clair' if sec else 'moquette'
    for L_ in (V.interieur, V.interieur2): L_.ajoute(P, F, fl, angle=20); L_.ajoute(P, F[:, ::-1], fl, angle=20)
    for L_ in (V.interieur, V.interieur2):
        if sec: L_.ajoute(*boite(-.10, .98, -1.35, .62, .10, 1.95, .04, 2, 1), 'tissu', couleur=(.05, .10, .28)); L_.ajoute(*boite(-.10, .80, -1.35, .50, .26, 1.70, .02, 1, 1), 'alu'); L_.ajoute(*boite(.70, 1.65, -1.25, .36, .80, 2.0, .02, 1, 1), 'blanc'); L_.ajoute(*boite(.72, .92, -1.35, .32, .46, 1.7, .02, 1, 1), 'plastique_clair'); [L_.ajoute(*boite(-.2, 2.33+H-2.52, z, .9, .02, .12, .004, 0, 1), 'blanc', 'plafond') for z in (-.6, -1.4, -2.2)]
        else: L_.ajoute(*boite(.50, .90, -1.7, .62, .56, .75, .01, 0, 1), 'bois', couleur=(.28, .17, .08)); L_.ajoute(*boite(-.45, .82, -1.25, .55, .40, .55, .01, 0, 1), 'bois', couleur=(.24, .15, .07)); L_.ajoute(*boite(.45, 1.36, -1.72, .46, .36, .5, .01, 0, 1), 'bois', couleur=(.30, .19, .09)); L_.ajoute(*boite(-.80, 1.55, -1.3, .16, .02, 1.7, .004, 0, 1), 'bois', couleur=(.20, .12, .06)); L_.ajoute(*boite(-.80, 1.10, -1.9, .16, .02, .7, .004, 0, 1), 'bois', couleur=(.20, .12, .06))
    A.articulations((1.255, zf-.80), None, zp0+.12); V.articule('porte_ard', (-C.d+.05, 1.2, zp1-.68), (0, 0, 1), -1.18); V.articule('porte_arg', (C.d-.05, 1.2, zp1-.68), (0, 0, 1), 1.18); [V.articule('battant_'+g, (s*.90, 1.4, zr+.05), (0, 1, 0), s*1.75) for g, s in (('g', 1), ('d', -1))]
    m = V.meta; m['coulisse'] = [round(-1.18, 3), .075]; m['toit'] = [0, round(yt, 3), round(zf-1.95, 3)]; m['places'].update({'avc': [-.05, 1.0, round(zf-2.02, 3)]}, **({'brancard': [-.10, 1.08, -1.35], 'arg': [.45, 1.05, -.75], 'ard': [-.55, 1.05, -.75]} if sec else {})); V.regl = dict(cibles=(15000, 900, 3400, 760, ), cible_h=(48000, 2600)); V.A = A; return V
def fourgon_secours(h=.010): return fourgon(h, 'secours')
RECETTES = {'utilitaire': fourgon, 'fourgon_secours': fourgon_secours}
if __name__ == '__main__':
    import sys, time, studio as S
    n = sys.argv[1]; h = float(sys.argv[2]) if len(sys.argv) > 2 else .024; vu = (sys.argv[3] if len(sys.argv) > 3 else 'avant|arriere|profil|pres').split('|'); t = time.time(); V = RECETTES[n](h); print('fait en %.1f s' % (time.time()-t)); o, v = ensemble(V); C = V.A.C; W = S.vues(C.zf-C.zr, o['P'][:, 1].max()); st = S.Studio(o, v, teinte=eval(sys.argv[4]) if len(sys.argv) > 4 else (.80, .80, .78)); S.planche(st, [W[k] if k in W else eval(k) for k in vu], f'/tmp/eqv/{n}.jpg', W=800, H=500, ss=1, ao=6); print(len(o['F']), 'triangles', round(time.time()-t, 1), 's')
