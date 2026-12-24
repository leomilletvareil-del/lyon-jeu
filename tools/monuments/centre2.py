"""Centre de Lyon, suite : Fourvière, Beaux-Arts, Bourse, églises, gare Saint-Paul… (une fonction par clé, prioritaire sur details.py)"""
from outils import *


# ===================================================================== Fourvière
def fourviere(m):
    m.tri = (34000, 5200); m.taille = 4096; m.dens_mur = 27; m.cell = 1024; m.cible = 214; m.nuit = dict(bas=(1.0, .74, .42), haut=(.42, .6, 1.0), force=1.25)
    s = m.s
    for t in ('16_BT_8.jpg', '16_BT_10.jpg'): m.retire(s.T == [i for i, p in enumerate(IMGS) if p.endswith(t)][0])      # statues photographiées sur panneaux
    f = m.facade(275, -789, -487, y=145); g = sorted([q for q in m.F if abs(q.az - 275) < 3 and abs(q.L - 18.1) < .6], key=lambda q: q.y1)[0]; S0 = m.facade(185, -759, -472, L=49.2); N0 = m.facade(6, -761, -495, L=47.8)
    m.echantillon('pierre', S0, 1.2, 134, 4.2, 145); m.uni('granit', (92, 96, 102), 6); m.uni('cuivre', (96, 142, 122), 6); m.uni('or', (214, 160, 60), 4); m.uni('bronze', (104, 140, 122), 6)
    vit = vitrail(m, 'vitrail', 1.6, 8.5, 1, 0); vit2 = vitrail(m, 'vitrail2', 2.1, 11, 5, 1); n = s.normales(); c = s.centres()
    m.escalier((n[:, 1] > .5) & (n[:, 1] < .82) & (c[:, 1] < 131.2) & (c[:, 0] < -788) & (s.ty != 'R'), tex='pierre')
    fait = [f, g, S0, N0]
    # --- façade : colonnes de granit, loggia aux anges, tympan, frises
    fus = [(0., 1.42), (5.42, 6.92), (11.08, 12.56), (16.74, 18.3)]; b = f.y0; car = [2.45, 4.3, 6.2, 8.1, 9.95, 11.75, 13.55, 15.4]
    m.sculpte(f, [nu(rect(a - .02, b - 1, d + .02, 142.35), 'pierre', w=-1.15) for a, d in fus] + [nu(rect(.75, 148.25, 17.45, 151.8), 'pierre', w=-1.0)])
    for a, d in fus:
        u = min(max((a + d) / 2, .72), 17.5); fu = tour([(.70, 0), (.70, .1), (.66, .2)] + [(.62 * (1 - .1 * k), 7.5 * k + .2) for k in np.linspace(.05, 1, 5)], 26); m.ajoute(m.mappe(joint([m.en_place(fu, f, u, 133.0, -.42)]), 'granit'), L=1)
        ba = joint([boite(-.80, 0, -.80, .80, 1.05, .80), boite(-.88, 0, -.88, .88, .35, .88), boite(-.86, .95, -.86, .86, 1.25, .86), tour([(.80, 1.25), (.86, 1.42), (.80, 1.6), (.72, 1.68), (.78, 1.85), (.70, 2.0), (.66, 2.55)], 20)]); m.ajoute(m.mappe(m.en_place(ba, f, u, 130.45, -.42), 'pierre'), L=1)
        m.ajoute(m.mappe(m.en_place(chapiteau(.62, 1.75), f, u, 140.65, -.42), 'pierre'), L=1)
    for u in car: statue_facade(m, 'ange', f, u, 148.38, 3.35, -.38, tri=1500); m.ajoute(m.mappe(m.en_place(joint([boite(-.42, 0, -.5, .42, .2, .30), boite(-.30, 3.3, -.9, .30, 3.5, .15)]), f, u, 148.2, -.3), 'pierre'))
    m.bosse(f, poly((1.1, 155.1), (17.2, 155.1), (17.2, 155.6), (9.2, 159.5), (1.1, 155.9)), .55, .1)
    m.bosse(f, rect(.1, 152.35, 17.9, 154.0), .16, .13); m.bosse(f, rect(.1, 145.2, 17.9, 147.5), .24, .11)
    for u in (3.42, 9.0, 14.65):      # archivoltes
        for r, e, w in ((2.12, .22, .0), (2.55, .16, .02)): t = np.linspace(.0, np.pi, 17); ch = [f.p3([u + r * np.cos(a), 142.65 + r * np.sin(a)], w) for a in t]; m.ajoute(m.projette(tube(ch, e * .5, 6, False), f))
    for v, h, e in ((142.35, .38, .3), (147.55, .6, .45), (151.85, .45, .35), (154.05, .8, .6)): m.corniche(f, -.1, 18.3, v, h, e)
    m.rampant(f, (-.15, 156.05), (9.05, 159.95), .6, .55, 0); m.rampant(f, (18.3, 156.05), (9.05, 159.95), .6, .55, 0)
    m.ajoute(m.mappe(m.en_place(croix(1.9, .55, .1), f, 9.05, 160.5, .1), 'pierre'), L=1)
    # --- fond du porche : murs nets, portail, frises
    por = image_porte(m, 'porte', (92, 66, 44), 2, 5, 1, True)
    m.sculpte(g, [nu(rect(-.1, g.y0 - .1, 6.3, 134.75)), nu(rect(11.9, g.y0 - .1, 18.3, 134.75)), nu(rect(.35, 137.6, 6.1, 140.6)), nu(rect(12.0, 137.6, 17.8, 140.5)), R(rect(8.0, g.y0, 10.1, 134.95), -.4, img=por, mat='bois')])
    m.bosse(g, rect(.2, 135.45, 6.1, 137.2), .25, .1); m.bosse(g, rect(12, 135.45, 17.8, 137.2), .25, .1); m.bosse(g, rect(7.6, 135.7, 10.7, 138.6), .5, .09)
    for u in (3.9, 9.05, 14.2): m.bosse(g, rond(u, 141.6, .85), .28, .08)
    m.corniche(g, .1, 6.2, 134.75, .6, .28); m.corniche(g, 12.0, 17.9, 134.75, .6, .28); m.corniche(g, .1, 6.2, 137.2, .3, .2, bandeau); m.corniche(g, 12, 17.9, 137.2, .3, .2, bandeau); colonnettes(m, g, (7.05, 11.05), g.y0, 138.0, .26, .3, n=12)
    # --- murs de la nef : contreforts, triples lancettes, étoile
    for q, x0 in ((S0, 0.), (N0, 10.55 - 16.55)):
        C = [nu(rect(-.1, 131.85, q.L + .1, 149.95)), nu(rect(-.1, q.y0 - 1, q.L + .1, 130.2))]; CC = [x0 + 16.55 * k + 10.8 for k in range(4)]; K = [x0 + 16.55 * k for k in range(4)]
        for u in CC:
            la = [trilobe(u + d - .74, 134.5, u + d + .74, 142.2) for d in (-2.1, 0, 2.1)]; C.append(R(ogive(u - 4.5, 131.95, u + 4.5, 142.0, 149.4), .0, [R(ogive(u - 3.35, 134.0, u + 3.35, 142.4, 147.7), -.45, [R(p, -.95, img=vit, mat='vitrail') for p in la] + [R(etoile(u, 145.8, 1.15, .42), -.95, img=rosace_img(m), mat='vitrail')])]))
            if 2 < u < q.L - 2: colonnettes(m, q, [u + d for d in (-3.1, -1.05, 1.05, 3.1)], 134.3, 142.1, .17, -.36); m.corniche(q, u - 3.6, u + 3.6, 133.7, .32, .28, bandeau)
            for r, e in ((3.6, .13), (4.35, .10)):
                t = np.array(ogive(u - r, 140, u + r, 142.2, 142.2 + r * 1.52).exterior.coords); t = t[t[:, 1] >= 142.1]; t = t[(t[:, 0] > .1) & (t[:, 0] < q.L - .1)]
                if len(t) > 4: o = np.argsort(np.arctan2(t[:, 1] - 142.1, t[:, 0] - u)); m.ajoute(m.projette(tube([q.p3(p, .03) for p in t[o]], e, 6, False), q))
        C += [nu(rect(u, 131.85, u + 4.95, 150.2), w=.42) for u in K] + [R(rect(u + .75, 146.4, u + 3.95, 155.4), .42) for u in K] + [nu(rect(u, q.y0 - 1, u + 5.0, 130.2), w=.34) for u in K]; m.sculpte(q, C)
        m.corniche(q, 0, q.L, 130.2, .55, .5); m.corniche(q, 0, q.L, 131.15, .75, .42); modillons(m, q, .2, q.L - .2, 150.1, .95, .5, .34, 1.06, arcs=True); m.corniche(q, 0, q.L, 151.75, .5, .7); m.corniche(q, 0, q.L, 152.7, .35, .55, bandeau)
        for u in K:   # consoles des contreforts
            if 0 <= u + 2.35 < q.L: m.ajoute(m.projette(m.en_place(joint([boite(-.42, 0, 0, .42, .7, .75), tour([(.4, .7), (.42, 3.2), (.7, 4.2), (.85, 5.0)], 10).bouge(t=(0, 0, .45))]), q, u + 2.35, 147.3, .42), q))
        for u in np.arange(.55, q.L, 1.1):    # garde-corps ajouré de la terrasse
            m.ajoute(m.projette(m.en_place(joint([boite(-.32, 0, -.12, .32, 1.15, .12), tour([(.34, 1.1), (.34, 1.25), (.2, 1.5), (.0, 1.85)], 4, A=20.).bouge(roty(np.pi / 4))]), q, u, 154.2, .1), q))
    # --- tours octogonales
    V = [q for q in m.F if q.y1 > 169 and 3 < q.L < 7.2]; tours = {}
    for q in V: tours.setdefault((q.centre[0] > -760, q.centre[2] > -482), []).append(q)
    for (arr, _), Q in tours.items():
        T = deroule(Q, tol=1.2); C = []; print('  tour', len(Q), len(T.F), round(T.L, 1)); fait += Q; bd = (129.4, 1.0) if arr else (134.7, 1.9)
        for i, q in enumerate(T.F):
            a, d = T.off[i], T.off[i + 1]; z = sombre(T, rect(a + .35, 156.4, d - .35, 166), .45, amin=1.2, simp=.1, ferme=.5); z = max(z, key=lambda p: p.area) if z else None
            if z is not None: x0, y0, x1, y1 = z.bounds; cu, r = (x0 + x1) / 2, min(max((x1 - x0) / 2, .5), .85); C.append(R(arc(cu - r - .5, 157., cu + r + .5, y1 - r + .1, 7), .12, [R(arc(cu - r, max(156.8, y0), cu + r, y1 - r, 7), -.5)])); colonnettes(m, T, (cu - r - .24, cu + r + .24), 157.1, y1 - r + .05, .13, .14)
            for o in sombre(T, rect(a + .5, bd[0] + bd[1] + .6, d - .5, 153.2), .55, amin=.2, simp=.08, ferme=.2): x0, y0, x1, y1 = o.bounds; e = affinity.scale(rond(0, 0, 1, 18), (x1 - x0) / 2, (y1 - y0) / 2); e = affinity.translate(e, (x0 + x1) / 2, (y0 + y1) / 2); C.append(R(e.buffer(.22), .08, [R(e, -.45, mat='verre')]))
        m.sculpte(T, [nu(rect(-1, bd[0] + bd[1] + .15, T.L + 1, 153.1))] + C); 
        for v, h, e, pr in ((153.3, .55, .3, corniche_classique), (155.3, .5, .42, bandeau), (167.2, 1.0, .5, corniche_classique), (bd[0], .6, .32, corniche_classique), (bd[0] + bd[1] - .35, .4, .28, bandeau)): m.corniche(T, 0, T.L, v, h, e, pr, L=1)
        modillons(m, T, 0, T.L, 166.2, .95, .42, .26, .95)
        for u in np.arange(.45, T.L, .92): m.ajoute(m.mappe(m.en_place(tour([(.24, 0), (.24, .7), (.31, .75), (.31, .95), (0, 1.35)], 6), T, u, 170, -.18), 'pierre'))
    # --- chevet : sept hautes baies entre colonnes engagées
    ap = [q for q in m.F if 156 < q.y1 < 157 and q.y0 > 128 and q.L < 3.2 and q.centre[0] > -730]; A = deroule(ap, tol=.8); fait += ap; CC = [4.95 + 5.567 * k for k in range(7)]
    C = [nu(rect(2.1, 130.7, 42.6, 133.7)), nu(rect(2.1, 135.1, 42.6, 145.0))]
    for u in CC: C.append(R(arc(u - 1.95, 135.35, u + 1.95, 147.55, 9), -.55, [nu(rect(u - 2, 135.3, u + 2, 146.6)), R(arc(u - 1.07, 135.75, u + 1.07, 145.65, 7), -1.05, img=vit2, mat='vitrail')])); C.append(R(rect(u + 1.95, 145.0, u + 3.62, 146.45), .30))
    m.sculpte(A, C + [R(rect(2.05, 145.0, CC[0] - 1.95, 146.45), .30)])
    for u in [CC[0] - 2.78] + [x + 2.78 for x in CC]:
        if 2.2 < u < 42.4: m.ajoute(m.projette(m.en_place(tour([(.62, 0), (.62, .5), (.52, .62), (.56, .8), (.46, .95), (.43, 9.0), (.5, 9.1), (.45, 9.2), (.62, 9.85), (.66, 9.9)], 16), A, u, 135.15, .12), A)); m.ajoute(m.mappe(m.en_place(joint([boite(-.7, 0, -.3, .7, 1.2, .72)]), A, u, 133.95, 0), 'pierre'))
    for u in CC:
        for r, e in ((2.05, .12), (2.75, .10)): m.ajoute(m.projette(tube([A.p3([u + r * np.cos(t), 147.55 + r * np.sin(t)], .02) for t in np.linspace(.05, np.pi - .05, 15)], e, 6, False), A))
    for v, h, e in ((129.0, .5, .3), (130.25, .5, .35), (133.75, .75, .32), (146.4, .35, .42), (151.6, .45, .35), (154.1, .5, .65), (156.2, .5, .5)): m.corniche(A, 2.05 if v in (146.4,) else 0, 42.7 if v in (146.4,) else A.L, v, h, e, L=1)
    modillons(m, A, 2.1, 42.7, 152.4, 1.0, .5, .34, 1.12, arcs=True)
    # --- galerie basse du chevet (crypte) : la photo y est trop floue, tout est redessiné
    ba = [q for q in m.F if 128 < q.y1 < 129.2 and q.L < 8 and q.centre[0] > -728]; B = deroule(ba, tol=.8); fait += ba; C = []; vit3 = vitrail(m, 'vitrail3', 2.4, 7, 9, 2)
    for i, q in enumerate(B.F):
        a, d = B.off[i], B.off[i + 1]; cu = (a + d) / 2
        if q.L < 5: continue
        if 20 < cu < 28: C += [R(ogive(cu - 1.75, 112.6, cu + 1.75, 117.6, 120.4), .12, [R(ogive(cu - 1.35, 112.7, cu + 1.35, 117.5, 119.9), -.6, img=vit3, mat='vitrail')]), R(arc(cu - .72, 123.0, cu + .72, 126.1, 7), -.5, img=vit3, mat='vitrail')] + [R(arc(cu + x - .28, 123.0, cu + x + .28, 125.3, 5), -.45, img=vit, mat='vitrail') for x in (-1.6, 1.6)]
        else: C.append(R(rect(cu - 2.62, 123.05, cu + 2.62, 126.2), .06, [R(arc(cu + x - .52, 123.1, cu + x + .52, 125.2, 6), -1.6, mat='pierre', tex='ombre') for x in (-1.95, -.65, .65, 1.95)])); colonnettes(m, B, [cu + x for x in (-2.6, -1.3, 0, 1.3, 2.6)], 123.05, 125.25, .13, -.05)
    m.uni('ombre', (70, 66, 62), 6); m.sculpte(B, [nu(B.union.buffer(.05), enfants=C)])
    for u in B.off[1:-1]: m.ajoute(m.mappe(m.en_place(colonne(9.2, .48, 14, 'corinthien'), B, u, 112.0, .15), 'pierre'))
    for v, h, e in ((121.2, .75, .5), (122.4, .35, .25), (126.6, .5, .4), (127.8, .55, .55)): m.corniche(B, 0, B.L, v, h, e, L=1, tex='pierre')
    for u in np.arange(.5, B.L, 1.0): m.ajoute(m.mappe(m.en_place(joint([boite(-.3, 0, -.1, .3, .75, .1), tour([(.32, .72), (.32, .85), (0, 1.3)], 4, A=20.).bouge(roty(np.pi / 4))]), B, u, 128.35, .1), 'pierre'))
    # --- statues : la Vierge dorée regarde la ville ; saint Michel sur l'abside
    pose_statue(m, 'vierge', (-758.4, 165.35, -452.6), 95, 5.6, 'or', 'or', 9000, L=2); m.ajoute(m.mappe(tour([(1.25, -1.4), (1.05, -.9), (1.05, -.2), (.85, 0), (.85, .25), (.95, .35), (.9, .45)], 12).bouge(t=(-758.4, 164.95, -452.6)), 'pierre'), L=2)
    pose_statue(m, 'saint_michel', (-721.5, 161.6, -480.1), 95, 4.6, 'bronze', 'bronze', 6000, L=2)
    chapelle(m, fait, vit)
    voisins(m, [q for q in m.F if (s.fid[q.idx] >= 100000).all() and q.aire > 10], volets=(120, 132, 126))
    autres(m, [*fait, *[q for q in m.F if (s.fid[q.idx] >= 100000).all()]], 18, seuil=.55, ferme=.2, simp=.09, w=-.3)


def chapiteau(r, h, n=8):
    """chapiteau à deux rangs de feuilles et volutes ; bas à 0, rayon de fût r"""
    k = h / r; S = [tour([(1.02 * r, -.06 * r), (1.08 * r, 0), (.92 * r, .1 * r), (.95 * r, .3 * h), (1.05 * r, .6 * h), (1.3 * r, .84 * h)], 20)]
    for yb, hf, dep, nf in ((.05, .42, 0, n), (.30, .50, .5, n), (.62, .30, .5, 4)):
        for i in range(nf):
            a = (i + dep) * 2 * np.pi / nf + (np.pi / 4 if nf == 4 else 0); w = r * (.38 if nf > 4 else .32); q = [(1.0, 0), (1.05, .35), (1.14, .7), (1.36, .92), (1.55 if nf > 4 else 1.8, .95), (1.52 if nf > 4 else 1.84, .78)]
            L = np.array([[(rr * r * (1 - .12 * abs(x)), (yb + hy * hf) * h, x * w * (1 - .55 * max(0, hy - .5) * 1.2)) for x in (-1, 0, 1)] for rr, hy in q]); L[:, 1, 0] += .06 * r; g = grille(L.transpose(1, 0, 2)); e = g.copie(); e.P = e.P[:, ::-1]; S.append(joint([g, e]).bouge(roty(-a)).matiere(A=50.))
    o = np.array([(np.cos(t) * x, np.sin(t) * x) for t, x in [(i * np.pi / 8 + np.pi / 4, [1.85, 1.5, 1.36, 1.5][i % 4]) for i in range(16)]]) * r; S.append(plaque(o, .84 * h, h)); return joint(S)


def chapelle(m, fait, vit):
    """ancienne chapelle de la Vierge et son clocher"""
    s = m.s; f = m.facade(185, L=40.2); fait.append(f); m.echantillon('chapelle', f, 12.0, 126.4, 16, 128.0); m.echantillon('clair', f, 11.6, 131.5, 12.1, 134.2); por = m.ech['porte']; C = [nu(rect(-.1, f.y0 - 1, 5.3, 128.0), 'chapelle'), nu(rect(11.2, f.y0 - 1, 32.5, 128.0), 'chapelle')]
    for u in (3.45, 14.05, 19.35, 24.65, 29.95):
        la = [trilobe(u + d - .27, 129.45, u + d + .27, 132.0, .7) for d in (-.69, 0, .69)]; C.append(R(ogive(u - 1.1, 129.3, u + 1.1, 132.1, 133.95), -.18, [R(p, -.45, img=vit, mat='vitrail') for p in la] + [R(etoile(u, 133.3, .38, .14), -.42, img=vit, mat='vitrail')])); colonnettes(m, f, [u + d for d in (-1.02, -.345, .345, 1.02)], 129.35, 132.0, .055, -.14, 'clair', 6); m.corniche(f, u - 1.25, u + 1.25, 129.05, .18, .16, bandeau)
    for u in (.55, 16.65, 21.95, 27.3): C += [nu(rect(u - .85, 128.6, u + .85, 134.2), 'clair', w=.16), R(rect(u - .55, 133.6, u + .55, 135.7), .2)]
    C += [nu(rect(u + .85, 128.6, u + 1.75, 134.6), 'clair') for u in (16.65, 21.95, 27.3)]
    u = 8.22; C.append(R(poly((5.35, f.y0 - 1), (11.25, f.y0 - 1), (11.25, 135.2), (8.4, 137.9), (5.35, 135.0)), .12, [voussures(7.2, 9.25, 125.9, 130.6, 131.9, 5.95, 10.5, 134.35, .9, 5, [nu(rect(7.1, 130.35, 9.4, 133), 'clair', w=-.78), R(rect(7.2, 125.9, 9.25, 130.25), -1.1, img=por, mat='bois')], .1)]))
    C += [R(arc(a - .95, 138.9, a + .95, 142.0, 7), -.18, [R(arc(a - .6, 139.0, a + .6, 141.5, 7), -.4, mat='bois')]) for a in (7.0, 9.5)] + [R(rond(8.05, 144.5, .85, 24), .1, [R(rond(8.05, 144.5, .68, 24), .02)])] + [R(arc(a - .27, 146.7, a + .27, 149.1, 5), -.45, tex='ombre', mat='pierre') for a in (7.55, 8.3, 9.15)]
    m.uni('ombre', (70, 66, 62), 6)
    m.uni('gris', (184, 176, 160), 7); fen = image_fenetre(m); C.append(R(rect(32.55, f.y0 - 1, 40.6, 138.5), .0, [R(surbaisse(34.85, 129.7, 37.5, 132.7, 133.3).buffer(.18, join_style=2), .06, [R(surbaisse(34.85, 129.7, 37.5, 132.7, 133.3), -.25, img=fen, mat='verre')], tex='clair'), R(rect(36.95, 135.1, 38.2, 136.7), -.22, img=fen, mat='verre'), R(rect(35.6, 124, 36.9, 126.1), -.25, img=por, mat='bois')], tex='gris', mat='enduit'))
    m.sculpte(f, C)
    for a, b in ((0, 5.3), (11.25, 32.5)): m.corniche(f, a, b, 128.1, .5, .24); modillons(m, f, a, b, 134.75, .38, .2, .13, .42, arcs=True); m.corniche(f, a, b, 135.35, .3, .28)
    for v, h, e in ((137.9, .55, .3), (142.95, .25, .2), (146.05, .4, .25), (151.2, .6, .35)): m.corniche(f, 5.3, 11.25, v, h, e)
    m.rampant(f, (5.3, 135.1), (8.4, 137.75), .28, .22, .12); m.rampant(f, (11.25, 135.1), (8.4, 137.75), .28, .22, .12); colonnettes(m, f, (6.45, 6.95, 9.5, 10.0), 126.6, 130.6, .13, -.15, 'clair')
    for q in m.F:     # autres faces du clocher, porche ouest, maison grise
        if q.centre[2] < -444.5 and q.centre[2] > -466 and q is not f and not (s.fid[q.idx] >= 100000).all():
            if 5.5 < q.L < 6.6 and q.y1 > 151:
                k = q.L / 2; m.sculpte(q, [R(arc(a - .95, 138.9, a + .95, 142.0, 7), -.18, [R(arc(a - .6, 139.0, a + .6, 141.5, 7), -.4, mat='bois')]) for a in (k - 1.25, k + 1.25)] + [R(arc(a - .27, 146.7, a + .27, 149.1, 5), -.45, tex='ombre', mat='pierre') for a in (k - .8, k, k + .8)]); fait.append(q)
                for v, h, e in ((137.9, .55, .3), (142.95, .25, .2), (146.05, .4, .25), (151.2, .6, .35)): m.corniche(q, 0, q.L, v, h, e)
            elif abs(q.L - 7.8) < .3 and abs(q.az - 274) < 4:
                m.sculpte(q, [voussures(2.35, 4.75, 125.9, 131.0, 132.6, 1.0, 6.25, 134.9, .9, 5, [nu(rect(2.2, 130.75, 4.9, 133.8), 'clair', w=-.78), R(quadrilobe(3.55, 132.4, .52), -1.1, img=vit, mat='vitrail'), R(rect(2.35, 125.9, 4.75, 130.65), -1.2, img=por, mat='bois')], .06)]); m.rampant(q, (0, 136.35), (3.75, 138.35), .3, .3); m.rampant(q, (7.8, 136.35), (3.75, 138.35), .3, .3); colonnettes(m, q, (1.6, 2.05, 5.05, 5.5), 127.0, 131.0, .13, -.12, 'clair'); fait.append(q)
            elif details_flou(m, q) and q.y1 > 130: m.sculpte(q, [R(q.union.buffer(.05), .002, [R(surbaisse(q.L / 2 - .8, v, q.L / 2 + .8, v + 2.4, v + 2.9), -.25, img=fen, mat='verre') for v in np.arange(sol_sous(q)[3] + 1.4, q.y1 - 3.4, 4.2)] if q.L > 3.4 else [], tex='gris', mat='enduit')]); m.corniche(q, 0, q.L, q.y1 - .4, .4, .35, tex='clair'); fait.append(q)


def details_flou(m, q): return finesse(m, q) < 14


# ===================================================================== églises
def eglise(m, vit=(0, 1), couronne=True, seuil=.52, w=-.42, ferme=.14, amin=.28, exclus=(), aire=6, bleu=None):
    """tout ce qui n'a pas été traité à la main : baies à vitraux, socle, corniches de rive"""
    im = vitrail(m, 'vitrail', 1.5, 7.5, vit[1] + 3, vit[0]); ex = {id(f) for f in exclus}
    for f in m.F:
        if id(f) in ex or m.s.K[f.idx].any() or f.aire < aire or f.L < 1.2: continue
        if (m.s.fid[f.idx] >= 100000).all(): voisins(m, [f]); continue
        vitres(m, f, seuil, w, ferme=ferme, simp=.07, amin=amin, vit=im, bleu=bleu)
    if couronne: couronne_murs(m, [f for f in m.F if not (m.s.fid[f.idx] >= 100000).all()], .4, .32, exclus)


def saint_bonaventure(m):
    m.taille = 4096; m.dens_mur = 26; m.cible = 196; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .74, .5), force=1.0); f = m.facade(341, L=38.6); m.echantillon('pierre', f, 20.6, 17.3, 24.6, 18.3); por = image_porte(m, 'porte', (62, 44, 34), 2, 5, 1, True); ros = rosace_img(m); b = f.y0
    im = vitrail(m, 'vitrail', 1.5, 7.5, 3, 0); verre = lambda c, r, w, s=.34: [R(q, w, mat='vitrail', img=ros, cadre=(c[0] - r, c[1] - r, c[0] + r, c[1] + r)) for q in sombre(f, rond(*c, r), s, px=.03, amin=.02, simp=.04, ouvre=0)]
    C = [portail(17.35, 20.65, b, 3.5, 5.6, 16.5, 22.3, 6.85, 1.5, 6, (17.45, 20.4, 3.45), por, w=.12), portail(9.75, 11.7, b, 2.1, 2.9, 9.35, 12.1, 3.85, .7, 4, (9.85, 11.6, 2.05), por, w=.08), portail(27.15, 29.0, b, 1.7, 2.4, 26.85, 29.75, 3.2, .7, 4, (27.25, 28.75, 1.65), por, w=.08)]
    C += [R(rond(19.35, 13.8, 3.42, 40), .1, [R(rond(19.35, 13.8, 3.1, 40), -.28, [R(rond(19.35, 13.8, 2.72, 40), -.6, verre((19.35, 13.8), 2.66, -.85))])]), R(rond(19.22, 20.65, 1.5, 28), .1, [R(rond(19.22, 20.65, 1.12, 24), -.35, verre((19.22, 20.65), 1.08, -.55))])] + [R(rond(*c, 1.28, 24), .06, [R(rond(*c, 1.02, 24), -.3, verre(c, .98, -.5, .5))]) for c in ((10.8, 7.0), (28.3, 5.9))]
    C += [R(rect(13.42, 5.2, 14.25, 18.4), .42), R(rect(25.05, 4.2, 25.75, 11.2), .42), R(rect(4.5, b, 6.75, 5.45), .55), R(rect(4.95, 5.4, 5.6, 11.3), .35), R(rect(16.55, 7.95, 22.45, 8.95), .3), R(rect(31.2, b, 33.2, 4.6), .35)]
    m.sculpte(f, C); m.rampant(f, (13.35, 18.4), (19.2, 26.25), .32, .3); m.rampant(f, (25.05, 18.4), (19.2, 26.25), .32, .3); m.corniche(f, 13.4, 25.1, 18.05, .3, .2, bandeau); m.corniche(f, 16.5, 22.5, 8.85, .2, .4, bandeau); m.corniche(f, 16.5, 22.5, 7.85, .2, .36, bandeau)
    for a, d in ((9.35, 10.75), (12.1, 10.75), (26.85, 28.3), (29.75, 28.3)): m.rampant(f, (a, 3.9 if a < 20 else 3.1), (d, 5.6 if a < 20 else 4.6), .14, .14, .06)
    for u in (16.45, 22.5): pinacle(m, f, u, 6.8, 3.6, .13, .28)
    m.ajoute(m.mappe(m.en_place(croix(1.5, .42, .08), f, 19.2, 26.2, .05), 'pierre'), L=1)
    m.uni('ombre', (58, 52, 46), 5); fait = [f]
    for q in m.F:
        if q.y1 > 30: cs = detecte(q, 25.2, 30.2, 1.35, .5, .4, .2); m.sculpte(q, [R(arc(u - .68, 25.1, u + .68, 29.6, 6), -.4, mat='bois') for u in cs]); lignes(m, q, ((24.6, .3, .2, 'b'), (31.2, .7, .4))); fait.append(q)
        elif 4.7 < q.L < 5.05 and q.y1 > 18: m.sculpte(q, gothique(m, q, (2.45,), 3.0, 14.9, 2.9, 2, 12.6, .45)); fait.append(q)
        elif abs(q.az - 71) < 3 and q.y1 < 12 and q.L > 8: cs = detecte(q, 1.0, 5.6, 5.6, .55, .3, .6); m.sculpte(q, gothique(m, q, cs, .95, 6.9, 5.7, 4, 3.6, .45, cadre=.25) + gothique(m, q, [u + d for u in cs for d in (-1.0, 1.0)], 8.0, 10.5, 1.45, 1, 9.6, .3, cadre=.12)); lignes(m, q, ((7.3, .25, .2, 'b'),)); fait.append(q)
        elif q.L > 60 and q.y1 < 9: m.sculpte(q, [*[c for (u, l, n) in ((3.35, 3.2, 2), (6.95, 3.2, 2), (13.4, 3.9, 3), (21.4, 3.9, 3), (29.2, 2.75, 2), (37.2, 2.5, 2), (44.1, 3.5, 2), (51.5, 3.6, 2), (58.2, 2.5, 2), (60.9, 2.4, 2)) for c in gothique(m, q, (u,), 1.75, 7.2, l, n, 4.9, .4)], portail(34.0, 35.9, q.y0, 2.0, 2.9, 33.5, 36.4, 3.6, .7, 4, (34.1, 35.8, 1.9), por, w=.12)]); fait.append(q)
        elif q.L > 60 and q.y0 > 10 or q.L > 60 and q.y1 > 18: cs = detecte(q, 12.0, 16.4, 1.9, .55, .4); m.sculpte(q, gothique(m, q, cs, 11.9, 16.7, 1.9, 2, 15.1, .35)); fait.append(q)
        elif abs(q.L - 22) < .8 and q.y1 < 9: m.sculpte(q, [c for (u, l, n, top) in ((3.75, 3.5, 3, 6.85), (11.0, 4.1, 3, 7.15), (18.2, 3.5, 3, 6.85)) for c in gothique(m, q, (u,), 1.45, top, l, n, 4.4, .4)]); fait.append(q)
    eglise(m, exclus=fait)


def saint_paul(m):
    m.taille = 4096; m.dens_mur = 30; m.cible = 202; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .72, .46), force=1.05); f = m.facade(222, L=8.6); b = f.y0; m.echantillon('pierre', f, 5.6, 19.0, 8.0, 21.2); por = image_porte(m, 'porte', (70, 54, 42), 2, 4, 2, True); ros = rosace_img(m); fait = [f]
    el = lambda c, a, d: affinity.translate(affinity.scale(rond(0, 0, 1, 32), a, d), *c)
    C = [portail(3.3, 6.25, b, 6.2, 8.2, .85, 7.55, 10.95, 1.9, 7, (3.45, 6.15, 6.05), por, w=.1), R(el((4.15, 14.5), 2.35, 1.62), .14, [R(el((4.15, 14.5), 1.95, 1.3), -.3, [R(q, -.55, mat='vitrail', img=ros, cadre=(2.3, 13.3, 6.0, 15.7)) for q in sombre(f, el((4.15, 14.5), 1.75, 1.15), .42, px=.03, amin=.02, simp=.04, ouvre=0)])])]
    C += [R(rect(0, b, .8, 18.6), .35), R(rect(7.8, b, 8.7, 18.6), .35), R(rect(.8, 12.15, 7.8, 12.95), .22)]
    def beffroi(q, cs, l=.95): return [R(ogive(u - l / 2, 21.95, u + l / 2, 24.9, 25.75), -.42, mat='bois') for u in cs]
    m.sculpte(f, C + beffroi(f, (2.02, 3.35, 5.05, 6.4)) + [R(q, -.4) for q in sombre(f, rect(3, 19.4, 5.4, 20.5), .5, amin=.2, simp=.06)]); lignes(m, f, ((18.55, .3, .25), (21.55, .3, .22), (26.35, .4, .35))); m.corniche(f, .75, 7.85, 13.0, .22, .34, bandeau); m.corniche(f, .75, 7.85, 11.95, .22, .3, bandeau)
    for u in (.4, 8.2): pinacle(m, f, u, 18.4, 1.9, .2, .3)
    for q in m.F:
        if q is not f and q.y1 > 26.5: cs = detecte(q, 21.9, 25.6, .95); m.sculpte(q, beffroi(q, cs)) if cs else None; lignes(m, q, ((18.55, .3, .25), (21.55, .3, .22), (26.35, .4, .35))); fait.append(q)
    g = m.facade(223, L=10.6); m.sculpte(g, [R(arc(6.05, g.y0, 9.4, 7.0, 9), .06, [R(arc(6.55, g.y0, 8.95, 7.0, 9), -.25, [R(rect(6.75, g.y0, 8.75, 5.95), -.5, img=image_porte(m, 'porte2', (104, 74, 48), 2, 3, 1), mat='bois')])]), R(ogive(2.7, 4.6, 4.45, 7.2, 8.5), -.35, [R(q, -.55, img=vitrail(m, 'vitrail', 1.5, 7.5, 4, 1), mat='vitrail', cadre=(2.7, 4.6, 4.45, 13)) for q in sombre(g, rect(2.7, 4.6, 4.45, 8.4), .55, amin=.05, simp=.05)])]); fait.append(g)
    h = m.facade(316, L=9.3); m.sculpte(h, [R(rond(4.6, 10.75, 2.05, 32), .08, [R(rond(4.6, 10.75, 1.75, 32), -.35, [R(q, -.55, mat='vitrail', img=ros, cadre=(2.85, 9, 6.35, 12.5)) for q in sombre(h, rond(4.6, 10.75, 1.7), .5, px=.03, amin=.02, simp=.04, ouvre=0)])])]); fait.append(h)
    eglise(m, (1, 2), exclus=fait)


def saint_georges(m):
    m.taille = 4096; m.dens_mur = 30; m.cible = 206; m.nuit = dict(bas=(1.0, .74, .46), haut=(.8, .78, .95), force=1.0); f = m.facade(284, L=5.0); b = f.y0; m.echantillon('pierre', f, .3, 13.6, .9, 15.0); por = image_porte(m, 'porte', (58, 42, 36), 2, 3, 2, True); ros = rosace_img(m, 'rosace', 8)
    C = [portail(1.45, 3.5, b, 5.0, 5.9, .2, 4.85, 8.35, 1.2, 6, (1.55, 3.4, 4.85), por, w=.08), R(rond(2.6, 12.55, 1.55, 32), .12, [R(rond(2.6, 12.55, 1.22, 32), -.25, [R(q, -.42, mat='vitrail', img=ros, cadre=(1.45, 11.4, 3.75, 13.7)) for q in sombre(f, rond(2.6, 12.55, 1.12), .55, px=.03, amin=.01, simp=.03, ouvre=0)])]), R(rect(0, 10.05, 5, 10.95), .32), R(ogive(2.25, 15.9, 3.0, 17.9, 18.5), -.45)]
    m.sculpte(f, C); m.corniche(f, 0, f.L, 10.85, .2, .45, bandeau); m.corniche(f, 0, f.L, 9.75, .3, .4); m.corniche(f, 0, f.L, 15.35, .3, .25); m.rampant(f, (0, 17.75), (2.55, 20.15), .22, .22); m.rampant(f, (5.0, 17.75), (2.55, 20.15), .22, .22)
    for u in (1.02, 4.0): statue_facade(m, 'saint0' if u < 2 else 'saint3', f, u, 3.3, 1.75, .12, tri=900); m.ajoute(m.mappe(m.en_place(boite(-.22, 0, -.1, .22, .22, .3), f, u, 3.1, 0), 'pierre'))
    statue_facade(m, 'saint1', f, 2.62, 16.0, 1.75, -.25, tri=900)
    for u in (.06, 4.94): pinacle(m, f, u, 8.2, 3.2, .12, .22)
    vitrail(m, 'vitrail', 1.5, 7.5, 5, 1); fait = [f]
    for az in (15, 192): q = m.facade(az, L=8.9); m.sculpte(q, gothique(m, q, (4.58,), 2.75, 13.95, 4.55, 4, 10.4, .45)); m.rampant(q, (0, 15.6), (q.L / 2, q.y1 - .1), .28, .3); m.rampant(q, (q.L, 15.6), (q.L / 2, q.y1 - .1), .28, .3); fait.append(q)
    for q in m.F:
        if q.L > 20 and q.y1 < 11 and q.y0 < 1: cs = detecte(q, 4, 9.2, 2.5, .6); m.sculpte(q, gothique(m, q, cs, 3.95, 9.4, 2.5, 2, 7.9)); lignes(m, q, ((3.3, .25, .18, 'b'),)); fait.append(q)
        elif q.L > 25 and q.y0 > 10: m.sculpte(q, [R(arc(u - .75, 11.55, u + .75, 12.5, 6), -.35, img=m.ech['vitrail'], mat='vitrail', cadre=(u - .8, 11.5, u + .8, 19)) for u in detecte(q, 11.6, 13.2, 1.5, .55, .3)]); fait.append(q)
        elif 2.4 < q.L < 3.4 and q.y1 > 15 and q.y0 < 0: m.sculpte(q, gothique(m, q, (q.L / 2 + .05,), 5.1, 13.35, 1.15, 1, 12.3, .3, cadre=.12)); fait.append(q)
    eglise(m, (1, 2), exclus=fait, seuil=.6)


def saint_bruno(m):
    m.taille = 4096; m.dens_mur = 28; m.cible = 198; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .7, .44), force=1.0); f = m.facade(346, L=11.4); m.echantillon('pierre', f, .5, 74.5, 2.6, 78); m.echantillon('crepi', m.facade(166, L=22.0), 3, 77, 14, 82); por = image_porte(m, 'porte', (78, 50, 36), 2, 5, 1); fait = [f]
    for q in m.F:
        if abs(q.az - 346) < 3 and q.centre[2] < -1480 and q.L < 7.5 or q is f:                       # façade baroque sur la cour
            z = q.y1 > 86; lignes(m, q, ((72.6, .35, .2, 'b'), (79.3, .35, .22, 'b'), (80.5, .75, .5), (82.6, .3, .2, 'b')) + (((88.35, .4, .25, 'b'), (89.2, .9, .6)) if z else ((81.6, .5, .35),)))
            if q is f: m.sculpte(q, [R(arc(a, 83.7, b, 86.6, 7), -.35) for a, b in ((.85, 2.15), (9.2, 10.5))] + [nu(rect(-.1, 73.1, 3.0, 79.2), w=.1), nu(rect(8.4, 73.1, 11.6, 79.2), w=.1)]); colonne_engagee(m, q, (.35, 2.72, 8.68, 11.05), 83.25, 88.3, .33, .12)
            elif 4 < q.L < 6.5:
                D = [z_ for z_ in sombre(q, rect(.4, q.y0, q.L - .4, 79), .5, amin=2, simp=.1, ferme=.5)]
                if D: a, b_, c, d = max(D, key=lambda p: p.area).bounds; m.sculpte(q, [R(rect(a - .25, q.y0, c + .25, d + .3), .1, [R(rect(a, q.y0, c, d), -.45, img=por, mat='bois')])]); fronton(m, q, (a + c) / 2, (c - a) / 2 + .6, d + .6, .7, .45, arrondi=True)
            fait.append(q)
    for q in m.F:
        if q not in fait and q.aire > 60 and q.y1 < 90 and q.y0 < 71: C = [nu(rect(-.1, 69, q.L + .1, 73.7), 'pierre', w=.08)]; vitres(m, q, .5, -.35, C, .3, .08, .6, vit=vitrail(m, 'vitrail', 1.5, 7.5, 4, 2)); fait.append(q)
    eglise(m, (2, 3), exclus=fait, seuil=.55, ferme=.3)


def ainay(m):
    m.taille = 4096; m.dens_mur = 30; m.cible = 206; m.nuit = dict(bas=(1.0, .72, .4), haut=(1.0, .7, .42), force=1.05); por = image_porte(m, 'porte', (70, 46, 32), 2, 4, 1, True); m.uni('ombre', (58, 50, 42), 5)
    f7 = m.facade(296, L=3.8); m.echantillon('pierre', f7, .2, 16.0, 1.4, 18); T = deroule([q for q in m.F if q.centre[0] < -373 and q.y1 > 22 and q.L < 4 and q.y0 < 0], tol=.6); fait = [*T.F]; c = T.off[[q is f7 for q in T.F].index(True)] + 1.55; b = -1.05; print('  porche', len(T.F), T.L, c)
    C = [portail(c - 1.28, c + 1.28, b, 3.6, 4.95, c - 1.95, c + 1.95, 5.75, .9, 5, (c - 1.25, c + 1.25, 3.4), por, w=.06), R(arc(c - .62, 6.7, c + .62, 9.7, 7), -.4, img=vitrail(m, 'vitrail', 1.5, 7.5, 4, 1), mat='vitrail', cadre=(c - 1, 6.7, c + 1, 16))]
    C += [R(arc(u - .32, 12.6, u + .32, 14.25, 6), -.3, mat='verre') for u in (c - 2.05, c, c + 2.05) if .4 < u < T.L - .4] + [R(arc(a, 18.75, a + 1.02, 20.35, 6), -.6, tex='ombre', mat='pierre') for a in (c - 3.45, c - 1.52, c + .55, c + 2.4) if .1 < a < T.L - 1.1]
    m.sculpte(T, C); lignes(m, T, ((6.0, .35, .28), (12.05, .3, .2, 'b'), (18.35, .25, .2, 'b'), (21.4, .22, .16, 'b')))
    for az, L_, du in ((300, 5.5, (2.1, 2.3)), (298, 6.1, (3.95, 3.7))):
        q = m.facade(az, L=L_); u, v = du; m.sculpte(q, [portail(u - .8, u + .8, b, 2.0, 2.9, u - 1.7, u + 1.7, 4.2, .5, 4, (u - .8, u + .8, 1.85), por, w=.05), R(arc(v - .45, 6.75, v + .45, 8.6, 7), -.35, img=m.ech['vitrail'], mat='vitrail', cadre=(v - .8, 6.7, v + .8, 14))]); lignes(m, q, ((6.35, .32, .24),)); fait.append(q)
    for q in m.F:
        if q.y1 > 17.5 and q.y0 > 6 and q.L > 6 and q not in fait: m.sculpte(q, [R(arc(u - .52, 15.45, u + .52, 17.55, 6), -.55, tex='ombre', mat='pierre') for u in detecte(q, 15.4, 18.2, 1.05, .5, .3, .1)] + [R(z, -.3, img=m.ech['vitrail'], mat='vitrail', cadre=cadre_vitrail(z, m.ech['vitrail'])) for z in map(net, sombre(q, rect(.3, 10.8, q.L - .3, 14.2), .5, amin=.3))]); lignes(m, q, ((15.1, .25, .18, 'b'),)); fait.append(q)
    eglise(m, (1, 2), exclus=fait, seuil=.55, ferme=.1)


# ===================================================================== musée des Beaux-Arts (palais Saint-Pierre)
def beaux_arts(m):
    m.taille = 4096; m.dens_mur = 24; m.cell = 1024; m.cible = 198; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .7, .42), force=1.05); m.cours = True
    portail_ = lambda g: abs(g.az - 350) < 4 and 3.2 < g.L < 4.8 and g.y0 < 2 and g.y1 < 11 and np.hypot(g.centre[0] - 88, g.centre[2] + 1042) < 9      # fond du grand portail : dessiné à part, plus bas
    Q_, G_ = m.facade(350, L=21.6), [g for g in m.F if portail_(g)]                          # pris avant toute sculpture : m.F change ensuite
    A = [q for q in m.F if abs(q.az - 350) < 3 and q.centre[2] < -1035 and finesse(m, q) > 20 and not portail_(q)]; f = m.facade(350, L=4.8); m.echantillon('pierre', f, .3, 13.6, 1.2, 17); m.echantillon('mur', f, .3, 8.9, 1.3, 10.4); fait = list(A); fen = image_fenetre(m, 'fen_ba', (236, 232, 222), 2, 4); vit = image_fenetre(m, 'vit_ba', (62, 66, 60), 4, 3); por = image_porte(m, 'porte', (98, 62, 46), 2, 5, 1); m.uni('marbre', (98, 96, 98), 8); m.uni('perron', (168, 160, 146), 5)
    sol0 = f.y0
    def travee(q, u, porte=False, l=1.42):
        C = []
        if porte: C.append(R(rect(u - 1.42, sol0, u + 1.42, 5.7), -.35, img=vit, mat='verre'))
        C += [R(rect(u - .68, 7.55, u + .68, 8.55), -.25, img=fen, mat='verre', cadre=(u - .68, 6.6, u + .68, 8.55)), R(rect(u - l / 2, 12.75, u + l / 2, 16.2), -.3, img=fen, mat='verre'), R(rect(u - l / 2, 18.7, u + l / 2, 21.55), -.3, img=fen, mat='verre'), R(rect(u - 1.0, 12.5, u + 1.0, 16.5), .0)]
        m.corniche(q, u - 1.12, u + 1.12, 16.95, .22, .42); fronton(m, q, u, 1.18, 17.25, .75, .5, arrondi=True); garde_balustres(m, q, u - .8, u + .8, 11.85, .9, .12, .24, 'pierre'); return [C[-1]] + C[:-1]
    for q in A:
        if q.L < 5.3 and q.y0 < 2: m.sculpte(q, travee(q, 2.72 if q.L > 4.5 else q.L / 2, q.L > 4.5)); m.corniche(q, 0, q.L, 11.05, .6, .45); m.corniche(q, 0, q.L, 10.15, .3, .2, bandeau); m.corniche(q, 0, q.L, 22.45, .4, .25, bandeau)
        elif q.L > 30 and q.y1 > 26:     # aile ouest, trois travées serrées à droite
            C = []
            for u in (28.75, 32.55): C += [R(rect(u - .7, 12.75, u + .7, 16.2), -.3, img=fen, mat='verre'), R(rect(u - .7, 18.7, u + .7, 21.55), -.3, img=fen, mat='verre'), R(rect(u - .6, 7.45, u + .6, 8.55), -.25, img=fen, mat='verre', cadre=(u - .6, 6.6, u + .6, 8.55)), R(rect(u - .62, 22.95, u + .62, 23.6), -.2, img=fen, mat='verre')]; fronton(m, q, u, 1.25, 17.3, .75, .5, arrondi=True); garde_balustres(m, q, u - .8, u + .8, 11.85, .9, .12, .24, 'pierre')
            m.sculpte(q, C + [R(rect(28.05, 2.55, 29.45, 5.45), -.3, img=fen, mat='verre'), R(rect(31.85, sol0, 33.25, 5.0), -.35, img=por, mat='bois')]); fronton(m, q, 32.55, 1.3, 6.0, .7, .45); m.corniche(q, 27.6, 30.0, 6.0, .35, .35); m.corniche(q, 24.6, q.L, 11.05, .6, .45)
        if q.y1 > 25 and q.L > 15 and q.y0 < 2: m.corniche(q, 0, q.L, 24.55, .7, .75); modillons(m, q, 0, q.L, 24.1, .45, .4, .2, .62)
        if q.y0 > 20 and q.y1 > 31 and q.L > 10: cs = (2.55, 7.05, 11.4); m.sculpte(q, [R(rect(u - .68, 27.55, u + .68, 30.2), -.28, img=fen, mat='verre') for u in cs]); [m.corniche(q, u - 1.05, u + 1.05, 30.35, .28, .32) for u in cs]; m.corniche(q, 0, q.L, 27.05, .35, .3); m.corniche(q, 0, q.L, 31.55, .6, .65); modillons(m, q, 0, q.L, 31.15, .4, .4, .2, .62)
    q = Q_     # grand portail
    m.ajoute(m.mappe(m.en_place(boite(21.52, .7, -1.35, 21.82, 24.6, -.5), q, 0, 0, 0), 'pierre'), 'taille', L=2)      # fente de 10 cm entre deux corps de la maquette : on voyait le ciel au travers
    if q.y0 < 2:
        fronton(m, q, 6.75, 2.95, 10.1, 1.6, .9, .1); d = q.n[[0, 2]]                                    # colonnes de marbre gris et perron : photo de la maquette, vues de rue 2022, sol au laser (place 1,90 m, seuil 2,80 m)
        for u in (4.46, 9.34): m.ajoute(m.mappe(m.en_place(boite(-.6, 1.2, -.3, .6, 2.45, .78), q, u, 0, 0), 'mur'), 'taille', L=2); m.ajoute(m.mappe(m.en_place(colonne(6.05, .40, 20, 'ionique'), q, u, 2.45, .28), 'marbre'), L=1); m.ajoute(m.mappe(m.en_place(boite(-.56, 8.5, -.3, .56, 10.1, .74), q, u, 0, 0), 'pierre'), 'taille', L=1)
        m.ajoute(m.mappe(m.en_place(boite(3.7, 1.3, -.55, 10.1, 2.8, .8), q, 0, 0, 0), 'perron'), 'taille', L=2); m.ajoute(m.mappe(marches(q.p3([3.4, 0], .8)[[0, 2]], q.p3([10.4, 0], .8)[[0, 2]], d, 5, .18, .35, 1.9), 'perron'), 'taille', L=1)
    for g in G_: m.sculpte(g, [R(rect(g.L / 2 - 1.42, 2.8, g.L / 2 + 1.42, 7.75), -.45, img=por, mat='bois')]); fait.append(g)
    # façades latérales : dessin du palais repris (les photos d'avion n'y valent rien)
    for q in m.F:
        if q in fait or q.L < 3 or q.y1 - q.y0 < 8: continue
        rue = (abs(q.az - 262) < 4 and q.centre[0] < 60 or abs(q.az - 87) < 8 and q.centre[0] > 142) and not m.cour(q) and q.y0 < 2
        if rue: flanc(m, q, fen, vit); fait.append(q)
    clo = [q for q in m.F if q not in fait and m.cour(q) and q.L > 15 and q.centre[2] < -960]
    for q in clo:
        if q.y1 < 12.5: n = max(1, round(q.L / 4.6)); p = q.L / n; m.sculpte(q, [R(q.union.buffer(.05), .002, [R(arc(p * (i + .5) - 1.55, q.y0, p * (i + .5) + 1.55, 6.2, 8), -1.1, tex='ombre', mat='pierre') for i in range(n)], tex='mur', mat='taille')]); colonne_engagee(m, q, [p * i for i in range(1, n)], q.y0, 8.6, .32, .1); m.corniche(q, 0, q.L, 8.9, .5, .4, tex='pierre'); m.corniche(q, 0, q.L, q.y1 - .45, .4, .4, tex='pierre')
        else: voisin(m, q, 'mur', 4.4, 4.6, .6 if q.y0 > 5 else 11.2, 1.25, 2.5, fen=fen)
        fait.append(q)
    voisins(m, [q for q in m.F if q not in fait and q.L > 2 and q.aire > 12 and finesse(m, q) < 14])


def flanc(m, q, fen, vit, pas=4.15):
    """travées sobres du palais : boutiques sous arcade, entresol, deux étages, corniche à modillons"""
    if 'ombre' not in m.ech: m.uni('ombre', (62, 56, 48), 5)
    n = max(1, round((q.L - .6) / pas)); p = (q.L - .6) / n; b = max(q.y0, sol_sous(q)[3]); C = []; inn = q.union.buffer(-.1); k = (q.y1 - 26.3) if q.y1 < 28 else 0.
    for i in range(n):
        u = .3 + (i + .5) * p; d = min(1.45, p * .38); G = [R(rect(u - d, b, u + d, 5.6), -.4, img=vit, mat='verre', tex='pierre'), R(rect(u - .66, 7.5, u + .66, 8.6), -.24, img=fen, mat='verre', tex='pierre', cadre=(u - .66, 6.5, u + .66, 8.6))]
        for v0, v1 in ((12.6, 15.7), (18.4, 20.9 + min(k, 0))): G.append(R(rect(u - .9, v0 - .25, u + .9, v1 + .25), .06, [R(rect(u - .68, v0, u + .68, v1), -.26, img=fen, mat='verre', tex='pierre')], tex='pierre', bord=False))
        C += [g for g in G if inn.contains(g.poly.buffer(-.1))]
        if q.union.contains(Point(u, 16.3)): fronton(m, q, u, 1.15, 16.45, .55, .4, arrondi=i % 2 == 0, tex='pierre') if q.L > 25 else m.corniche(q, u - 1.1, u + 1.1, 16.1, .3, .38, tex='pierre')
    P = [R(rect(.3 + i * p - .35, 11.9, .3 + i * p + .35, q.y1 - 1.6), .1, tex='pierre') for i in range(n + 1)]
    m.sculpte(q, [R(q.union.buffer(.05), .002, P + C, tex='mur', mat='enduit')] + [R(rect(-.1, q.y0 - 1, q.L + .1, b + .35), .08, tex='pierre', mat='taille')]); lignes(m, q, ((10.2, .3, .2, 'b'), (11.1, .55, .42), (6.4, .35, .25, 'b')), 'pierre'); m.corniche(q, 0, q.L, q.y1 - .75, .75, .7, tex='pierre'); modillons(m, q, 0, q.L, q.y1 - 1.2, .45, .4, .2, .62, 'pierre')


# ===================================================================== Palais de la Bourse
def bourse(m):
    m.taille = 4096; m.dens_mur = 25; m.cible = 200; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .68, .38), force=1.05); sans_rose(m); fait = []
    A = m.facade(1, 308, -726, L=7.1); a = copie(m, 'aile', A, 0, A.y0 + .1, A.L, 17.7); m.echantillon('pierre', A, .2, 5.6, 6.8, 7.2); O = m.facade(271, L=29.4); E = m.facade(91, L=29.8); por = image_porte(m, 'porte', (66, 52, 40), 2, 4, 2, True, .3); fen = image_fenetre(m, 'fen_bo', (110, 84, 62), 2, 4); arc_ = copie(m, 'arcade', E, 4.6, E.y0 + .05, 8.1, 7.1)
    # longs côtés : arcades, étage, lucarnes. Les affiches du côté ouest cèdent la place aux arcades du côté est
    ca = [2.13 + 4.22 * i for i in range(7)]
    for q in (O, E):
        C = []; dv = 0.
        cs = [u for u in (detecte(q, 9.8, 13.0, 1.5, .55) or ca)]; cs = cs if len(cs) == 7 else [u + (.25 if q is E else 0) for u in ca]
        for u in cs:
            u2 = u + (-.25 if q is E else 0.); 
            if q is O: C.append(R(rect(u - 1.75, q.y0, u + 1.75, 7.0), .02, [R(arc(u - 1.32, q.y0, u + 1.32, 5.35, 8), -.5, img=arc_, mat='verre', cadre=(u - 1.75, q.y0, u + 1.75, 7.0))], img=arc_, bord=False))
            else: C.append(R(arc(u2 - 1.32, q.y0, u2 + 1.32, 5.35, 8), -.5, mat='verre'))
        C += rangee(m, q, cs, 9.8, 13.05, 1.5, 0, .3, .22, .08, 'arc', .75, .6, .42) + [R(arc(u - .82, 18.0, u + .82, 20.9, 7).buffer(.25), .16, [R(arc(u - .78, 18.0, u + .78, 20.9, 7), -.25, mat='verre')]) for u in cs]
        m.sculpte(q, C); lignes(m, q, ((7.6, .7, .5), (8.75, .45, .3, 'b'), (15.35, .45, .3), (16.15, .8, .75))); fait.append(q); colonne_engagee(m, q, [(a_ + b_) / 2 for a_, b_ in zip(cs, cs[1:])], q.y0 + .8, 4.9, .3, .05)
    for q in m.F:      # ailes sud : de grandes affiches couvraient la façade, on y repose l'aile nord
        if abs(q.az - 181) < 3 and 6 < q.L < 7 and q.y0 < 1 and 17 < q.y1 < 18:
            C = [R(arc(u - 1.32, v0, u + 1.32, v1 - 1.32, 8), -.4, img=a, mat='verre', cadre=(0, q.y0 + .1, q.L, 17.7)) for u in (q.L * .23, q.L * .765) for v0, v1 in ((1.95, 6.15), (9.3, 13.75))]; m.sculpte(q, [R(q.union.buffer(.05), .003, C, img=a, cadre=(0, q.y0 + .1, q.L, 17.7))]); fait.append(q)
        elif abs(q.az - 1) < 3 and 6 < q.L < 7.4 and q.y1 < 18.2: m.sculpte(q, [R(arc(u - 1.32, v0, u + 1.32, v1 - 1.32, 8), -.4, mat='verre') for u in (1.55, 5.35) for v0, v1 in ((1.95, 6.15), (9.3, 13.75))]); fait.append(q)
    for q in fait[2:]: [garde_balustres(m, q, u - 1.35, u + 1.35, v, .85, .1, .26) for u in (1.55, min(5.35, q.L - 1.35)) for v in (1.1, 8.45)]
    N = m.facade(1, 318, -728, L=15.5); S = m.facade(180, 318, -663, L=16.4); ar = copie(m, 'arche', N, 2.05, 1, 5.5, 8.1); bd = copie(m, 'bande', N, 2.05, 6.9, 5.4, 8.6); as_ = copie(m, 'arches', S, 6.45, 2.1, 10.05, 6.8)
    m.sculpte(N, [R(rect(6.15, 1, 9.6, 8.1), .02, [R(arc(7.88 - 1.35, .9, 7.88 + 1.35, 4.45, 8), -.6, img=por, mat='bois')], img=ar, bord=False)] + [R(arc(u - 1.35, .9, u + 1.35, 4.45, 8), -.6, img=por, mat='bois') for u in (3.75, 11.75)] + [R(arc(u - 1.42, 9.0, u + 1.42, 12.05, 8), -.45, mat='verre') for u in (3.8, 7.92, 11.95)] + [R(rect(5.4, 18.0, 10.3, 23.0), .25)]); m.bosse(N, rect(5.6, 18.2, 10.1, 22.6), .4, .1, .25); fait.append(N)
    m.sculpte(S, [R(rect(u - 1.8, 2.1, u + 1.8, 6.8), .02, [R(arc(u - 1.4, 2.2, u + 1.4, 4.9, 8), -.6, tex='ombre', mat='fer')], img=as_, bord=False) for u in (3.75, 12.75)] + [R(arc(8.25 - 1.4, 2.2, 8.25 + 1.4, 4.9, 8), -.6, tex='ombre', mat='fer')] + [R(rect(u, 6.8, u + 3.3, 8.75), .03, img=bd, bord=False) for u in (1.6, 4.9, 8.2, 11.5)] + [R(arc(u - 1.5, 9.6, u + 1.5, 12.8, 8), -.45, mat='verre') for u in (3.75, 8.25, 12.75)] + [R(arc(u + d - .72, 17.4, u + d + .72, 19.8, 7), -.35, mat='verre') for u in (3.75, 8.25, 12.75) for d in (-.95, .95)]) if m.uni('ombre', (46, 42, 40), 4) else 0; fait.append(S)
    for q, us in ((N, (.35, 1.55, 5.75, 10.0, 14.0, 15.2)), (S, (.55, 1.75, 5.95, 10.55, 14.75, 15.85))): colonne_engagee(m, q, us, 1.0, 7.0, .33, .12); colonne_engagee(m, q, us, 9.0, 14.75, .33, .12)
    for u in (3.8, 7.92, 11.95): garde_balustres(m, N, u - 1.45, u + 1.45, 8.2, .85, .2, .26)
    for u in (3.75, 8.25, 12.75): garde_balustres(m, S, u - 1.55, u + 1.55, 8.7, .85, .2, .26); garde_balustres(m, S, u - 1.6, u + 1.6, 16.45, .85, .2, .26); garde_balustres(m, S, u - 1.6, u + 1.6, 1.35, .8, .2, .26)
    lignes(m, N, ((7.1, .55, .45), (8.0, .25, .2, 'b'), (14.8, .8, .5), (16.0, .5, .6))); lignes(m, S, ((7.15, .5, .4), (8.45, .25, .5, 'b'), (14.9, .8, .5), (15.95, .5, .6), (21.0, .8, .6)))
    # pavillons d'angle
    for q in m.F:
        if q not in fait and q.L > 12 and q.y1 > 22 and q.y0 < 1 and finesse(m, q) > 25:
            n = 4 if q.L > 17 else 3; cs = detecte(q, 9.6, 12.95, 1.6, .55); C = []
            if len(cs) < 3: cs = [q.L * (i + .5) / 4 for i in range(4)]
            C += rangee(m, q, cs, 2.2, 5.15, 1.55, 0, .32, .25, .1, 'arc', .55, .6, .42) + rangee(m, q, cs, 9.6, 12.9, 1.62, 0, .32, .25, .1, 'tri', .7, .75, .45)
            c3 = detecte(q, 17.3, 20.2, 1.5, .62); C += rangee(m, q, c3, 17.25, 20.1, 1.5, .22, .3, .22, .08, None); m.sculpte(q, C); lignes(m, q, ((.75, .3, .22, 'b'), (7.1, .75, .45), (8.35, .35, .28, 'b'), (15.35, .45, .3), (16.15, .75, .7), (21.35, .8, .7))); modillons(m, q, .1, q.L - .1, 15.75, .4, .5, .2, .6); fait.append(q)
        elif q not in fait and 3 < q.L < 4 and q.y1 > 22: lignes(m, q, ((.75, .3, .22, 'b'), (7.1, .75, .45), (8.35, .35, .28, 'b'), (15.35, .45, .3), (16.15, .75, .7), (21.35, .8, .7)))
    autres(m, fait, 14, seuil=.52, ferme=.25, simp=.12, amin=.7, w=-.3)


# ===================================================================== gare Saint-Paul, postes, mairies, pavillons
def enseigne(m, nom, texte, l, h, fond, encre=(52, 50, 48), police=cv2.FONT_HERSHEY_DUPLEX):
    """texte gravé en lettres simples sur un bandeau uni"""
    e = 48; W, H = int(l * e), int(h * e); a = np.full((H, W, 3), fond[::-1], np.uint8); s = 1.; (w, hh), _ = cv2.getTextSize(texte, police, 1., 2); s = min(W * .92 / w, H * .62 / hh); (w, hh), _ = cv2.getTextSize(texte, police, s, 2); cv2.putText(a, texte, ((W - w) // 2, (H + hh) // 2), police, s, encre[::-1], max(1, int(round(s * 1.6))), cv2.LINE_AA); m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return m.ech[nom]


def gare_saint_paul(m):
    m.taille = 4096; m.dens_mur = 24; m.cible = 200; sans_rose(m); m.echantillon('pierre', m.F[1], .1, 18.9, .6, 20); vit = verriere_img(m, 'verriere', (70, 96, 88), 6, 6); fen = image_fenetre(m); fait = []; f = m.facade(84, L=11.9)
    for q in m.F:
        if q.L < 2.5 or q.y1 < 20: continue
        b = max(q.y0, sol_sous(q)[3] - .1); C = []; cs = detecte(q, 6.6, 11.6, 2.6, .62, .4, .5) if q.y0 < 5 else []
        C = [R(arc(u - 1.6, b, u + 1.6, 10.65, 9), .1, [R(arc(u - 1.3, b, u + 1.3, 10.65, 9), -.45, img=vit, mat='verre')]) for u in cs]
        for v0, v1, fr in ((15.2, 17.85, 'tri' if q is f else 'plat'), (20.1, 22.6, 'plat')): C += rangee(m, q, detecte(q, v0, v1, 1.3, .62, .4, .3), v0, v1, 1.3, 0, .3, .2, .08, fr, .4, .6, fe=.38, img=fen)
        if q is f: C.append(R(rect(.4, 12.75, 11.5, 13.75), .05, img=enseigne(m, 'nom', 'GARE SAINT-PAUL', 11.1, 1.0, (188, 180, 162)))); G = [f.p3([0, 0], .0)]; m.ajoute(m.mappe(m.en_place(boite(.1, 0, 0, 11.8, .22, 1.0), q, 0, 13.85), 'pierre'), L=1); grillage(m, q, .15, 11.75, 14.07, 1.0, .95)
        if C: m.sculpte(q, C)
        lignes(m, q, ((13.75, .55, .42), (19.6, .22, .16, 'b'), (23.55, 1.0, .8)) if q is not f else ((23.55, 1.0, .8),)); modillons(m, q, .1, q.L - .1, 23.15, .42, .45, .2, .55); fait.append(q)
    m.rampant(f, (0, 25.7), (5.95, 28.6), .4, .45); m.rampant(f, (11.9, 25.7), (5.95, 28.6), .4, .45); autres(m, fait, 20, seuil=.5, ferme=.3, simp=.1, amin=.6)


def grillage(m, f, u0, u1, v, h, w, pas=.13, r=.011, tex='fer'):
    """garde-corps de fer d'un balcon : lisses, barreaux, volutes simples"""
    if tex not in m.ech: m.uni(tex, (44, 44, 46), 2)
    S = [tube(f.chemin(u0, u1, v + y, w), .022 if y > .5 else .014, 5, False) for y in (.08, h * .82, h)]
    for u in np.arange(u0, u1 + .01, pas): S.append(tube([f.p3([u, v + .08], w), f.p3([u, v + h * .82], w)], r, 4, False))
    for u in np.arange(u0 + .5, u1 - .2, 1.0): t = np.linspace(0, 2 * np.pi, 11); S.append(tube([f.p3([u + .26 * np.cos(a), v + h * .45 + .26 * np.sin(a)], w + .012) for a in t], .012, 4, False))
    for u in (u0, u1): S.append(tube([f.p3([u, v + h], w), f.p3([u, v + h], 0)], .02, 5, False))
    m.ajoute(m.mappe(joint(S), tex), 'fer')


def hotel_des_postes(m):
    m.taille = 4096; m.dens_mur = 15; m.cible = 200; m.k_eq = .45; m.echantillon('pierre', m.F[4], 26, 5.2, 29, 5.9); fait = []
    for q in m.F:
        if q.L > 25 and 29 < q.y1 < 30.5 and q.y0 < 3: m.sculpte(q, [R(rect(-.1, 23.1, q.L + .1, 25.9), .05, tex='pierre')] + [R(z, -.18, mat='verre') for z in sombre(q, rect(.2, q.y0, q.L - .2, 22.6), .72, amin=.8, simp=.15, ferme=.2, bleu=12) if z.area < 12]); fait.append(q)                        # nom de l'hôtel effacé
        elif q.y0 < 0 and q.y1 > 17 and q.L > 7 and q.y1 < 24: lignes(m, q, ((q.y1 - 1.0, .9, .8), (5.3, .4, .28, 'b')) + (((13.9, .3, .25, 'b'),) if q.y1 > 20 else ()))
    autres(m, fait, 40, seuil=.5, ferme=.5, simp=.2, amin=1.3)


def mairie(m, rangs, L_, pas=(), couleur=None):
    fen = image_fenetre(m); fait = []
    for q in m.F:
        if q.L < 4 or finesse(m, q) < 20 or q.y1 - q.y0 < 7: continue
        C = []
        for v0, v1, l, cintre, fr in rangs: C += rangee(m, q, detecte(q, v0, v1, l, .6, .4, .3), v0, v1, l, cintre, .28, .16, .07, fr, .35, .5, .34, mat='verre')
        m.sculpte(q, C) if C else None; lignes(m, q, L_); fait.append(q)
    return fait


def mairie_1(m): m.taille = 2048; m.dens_mur = 30; m.cible = 200; m.echantillon('pierre', m.F[0], 7, 13.4, 9, 13.9); f = mairie(m, ((17.9, 19.6, 1.15, 0, None), (14.5, 16.6, 1.15, 0, None), (11.2, 13.1, 1.15, 0, None)), ((13.75, .25, .14, 'b'), (17.2, .2, .1, 'b'), (20.4, .45, .5))); autres(m, f, 20, seuil=.5, amin=.6); tricolore(m); drapeaux(m, m.facade(178, L=28.2), (10.6,), 14.2)
def mairie_2(m): m.taille = 2048; m.dens_mur = 32; m.cible = 196; m.echantillon('pierre', m.F[1], 6.0, 5.0, 6.9, 8.5); m.mur_auto = (196, 186, 164); f = mairie(m, ((.9, 3.8, 1.35, 0, 'plat'), (6.6, 9.2, 1.45, 0, 'plat'), (11.6, 12.6, 1.45, 0, None)), ((-.1, .3, .2, 'b'), (4.7, .4, .3), (10.6, .3, .2, 'b'), (14.2, .8, .7))); autres(m, f, 20, seuil=.5, amin=.6); tricolore(m); drapeaux(m, m.facade(113, L=6.7), (3.35,), 5.6)
def mairie_4(m): m.taille = 4096; m.dens_mur = 32; m.cible = 200; m.echantillon('pierre', m.F[0], 3.2, 91, 4.0, 95); f = mairie(m, ((86.4, 89.2, 1.2, .25, None), (91.9, 94.6, 1.2, 0, 'plat')), ((85.6, .3, .22, 'b'), (90.6, .4, .3), (95.6, .7, .6))); autres(m, f, 14, seuil=.5, amin=.5); tricolore(m); drapeaux(m, m.facade(172, L=5.6), (2.8,), 91.4)


def drapeaux(m, f, us, v, w=.3):
    for u in us:
        for k in (-1, 0, 1): drapeau(m, f.p3([u + k * .45, v], w), f.az + k * 16, ('bleu', 'blanc', 'rouge'), 2.0, .8)
