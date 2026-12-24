"""Recettes des véhicules sur rails : tram à cinq caisses (cabine, nacelle à portes, bogie central), métro (motrice, remorque), funiculaire. Caisses symétriques, portes des deux côtés, y = 0 au niveau du rail.
Le tram se compose dans src/vehicules/rails.js : tram_tete, tram_nacelle, tram_bogie, tram_nacelle, tram_tete retournée (32 m)."""
from transport import *
def flanc(z0, z1, y0, y1, r=.05): return bloc('x', rect(z0, z1, y0, y1), r, .5, 1)
def essieux_rail(E, Z, x=.72, r=.30, l=.12, mat='acier'):
    for z in Z:
        for s_ in (1, -1): E.cyl((s_*(x-l/2), r, z), (s_*(x+l/2), r, z), r, mat, 26); E.cyl((s_*(x-l/2-.02), r, z), (s_*(x-l/2), r, z), r+.025, mat, 26)
        E.cyl((-x, r, z), (x, r, z), .07, 'dessous', 10)
def porte_rail(E, v, z, l=1.30, y0=.40, y1=2.46, w=1.2, seuil='orange'):
    """Porte double vitrée, des deux côtés ; les deux vantaux coulissent le long de la caisse (porte_ar* vers l'arrière, porte_av* vers l'avant)."""
    for a, b, pi, k in ((z-l/2, z-.007, 'porte_ar*', -1), (z+.007, z+l/2, 'porte_av*', 1)):
        v.baie(flanc(a, b, y0, y1, .05), 'v2', mat='verre', cadre='laque', bord=.075, prof=.014, piece=pi); [E.V.articule(pi[:-1]+c, (g*w, (y0+y1)/2, 0), (0, 0, 1), k*(l/2-.03)) for g, c in ((1, 'g'), (-1, 'd'))]
    E.V.meta['coulisse'] = [round(l/2-.03, 3), .055, 2]
    for s_ in (1, -1): E.boite((s_*(w-.06), y0-.025, z), (.14, .025, l), seuil, .006); E.boite((s_*(w+.004), y1+.10, z), (.012, .03, l*.8), 'led', .004, feu='decor')
def salle(E, zf, zr, w=1.2, y=.36, haut=2.92, portes=(), assise=(.10, .16, .30), pas=.86, large=True):
    """Plancher, plafond lumineux, sièges dos à dos, barres."""
    m, L = (zf+zr)/2, zf-zr; E.boite((0, y-.02, m), (2*w-.12, .05, L-.06), 'plastique', .008); E.boite((0, haut, m), (2*w-.25, .03, L-.10), 'ciel', .008); [E.boite((s_*.55, haut-.025, m), (.14, .02, L-.35), 'blanc', .006, feu='plafond') for s_ in (1, -1)]
    z = zf-.55
    while z > zr+.45:
        if not any(abs(z-p) < 1.05 for p in portes):
            for s_ in (1, -1): [E.siege(s_*x, y+.36, z, .88, 'tissu', 1, assise) for x in ((w-.30, w-.76) if large else (w-.30,))]
        z -= pas
    hb = max(haut-.42, min(y+1.92, haut-.10)) # au-dessus des têtes : à hauteur d'yeux, elle barrait la vue du voyageur
    for s_ in (1, -1): E.tube([(s_*.34, hb, zf-.25), (s_*.34, hb, zr+.25)], .016, 'satin', 9)
    for p in portes: [E.tube([(q*.42, y, p+d), (q*.42, haut, p+d)], .018, 'satin', 8) for q in (1, -1) for d in (.72, -.72)]
def poste(E, z, y, x=0.0):
    """Poste de conduite : pupitre, siège, manipulateur."""
    E.boite((x, y+.62, z+.62), (1.35, .42, .55), 'plastique', .07, n=3); E.cadre((x, y+.90, z+.46), (.30, 0, 0), (0, .06, .07), 'ecran', 'compteur'); E.siege(x, y+.46, z-.12, 1.0, 'tissu', 1, (.03, .03, .035)); [E.tour([(0, 0), (.09, 0), (.115, .012), (.13, 0)], (x+q, y+.84, z+.40), (x+q, 99, z+.40), 'noir', 14) for q in (.32, -.32)]
    return dict(posture='assis', bassin=[x, round(y+.56, 3), round(z-.10, 3)], dossier=12, mains=[[x+.32, round(y+.98, 3), round(z+.38, 3)], [x-.32, round(y+.98, 3), round(z+.38, 3)]], volant=[x, round(y+.98, 3), round(z+.42, 3)], incl_volant=60, pieds=[[x+.12, y+.10, round(z+.55, 3)], [x-.12, y+.10, round(z+.55, 3)]], yeux=[x, round(y+1.30, 3), round(z-.02, 3)])
def finit_rail(E, v, cond=None, deux=.95, y_bas=None, cibles=(14000, 900, 3800, 760), h=(42000, 2600), places=None):
    v.coupe('peau', lambda P: P[:, 1]-deux, 'jupe'); v.pose({'peau': 'peinture', 'bas': 'plastique'}); v.pose({'jupe': 'peinture'}, option='toit'); E.V.regl = dict(cibles=cibles, cible_h=h, tourne=False); m = E.V.meta; m.setdefault('roues', []); m.setdefault('rayonRoue', .3); m.setdefault('empattement', 3.0); m.setdefault('voie', 1.435)
    E.fiche(cond or dict(posture='assis', bassin=[.9, 1.0, 0], dossier=10, mains=[[1.0, 1.25, .3], [.8, 1.25, .3]], volant=[.9, 1.25, .4], incl_volant=60, pieds=[[1, .5, .4], [.8, .5, .4]], yeux=[.9, 1.65, 0]), None, places=places or {}); return E.V
def soufflet_rail(E, z, l, w=1.02, y0=.42, y1=2.96):
    S = []; n = 9
    for i in range(n): k = 0 if i % 2 else .075; q = section_ronde(2*(w-k), (y1-y0)-2*k, .15, 4); S.append(np.stack([q[:, 0], q[:, 1]+(y0+y1)/2, np.full(len(q), z+l*i/(n-1))], 1))
    P, F = loft(np.array(S), False); F = F if l > 0 else F[:, ::-1]; E.pose(P, F, 'plastique', angle=25); E.pose(P*[.985, .99, 1], F[:, ::-1], 'plastique_clair', angle=25); E.boite((0, .37, z+l/2), (1.9, .03, abs(l)), 'plastique', .005)
SEC_T = [(.28, 1.13), (.60, 1.20), (1.5, 1.20), (2.45, 1.185), (2.95, 1.12), (3.24, .98)]
def toit_rail(E, za, zb, w=.86, y=3.20, dy=.26, n=2):
    for i in range(n): m = za+(zb-za)*(i+.5)/n; l = abs(zb-za)/n-.12; q = E.coque([(m+l/2, [(y-.02, w), (y+dy, w-.08)]), (m-l/2, [(y-.02, w), (y+dy, w-.08)])], y+dy, y-.05, m+l/2, m-l/2, .06, .05); q.pose({'peau': 'peinture'}); [E.boite((0, y+dy+.004, m+d*l), (w*1.3, .012, l*.28), 'plastique', .004) for d in (.25, -.25)]
def tram_tete(h=None):
    """Cabine : nez arrondi très fuyant, grand pare-brise, girouette, un bogie, une porte simple derrière la cabine."""
    E = Engin('tram_tete'); L = 6.60; zf, zr = L/2, -L/2; n = [(y, x*k) for (y, x), k in zip(SEC_T, (.60, .63, .60, .56, .52, .46))]; m = [(y, x*k) for (y, x), k in zip(SEC_T, (.90, .92, .91, .90, .88, .84))]
    v = E.coque([(zf, n), (zf-.85, m), (zf-1.95, SEC_T), (zr, SEC_T)], [(zf-1.2, 3.18), (zf-2.2, 3.24), (zr, 3.24)], .28, [(.28, zf-.30), (.52, zf-.05), (.85, zf), (1.20, zf-.05), (1.9, zf-.42), (2.6, zf-.98), (3.0, zf-1.45), (3.24, zf-1.95)], zr, .10, .034, rz=.10, lisse=(.03, .25)); v.coupe('peau', lambda P: P[:, 2]-zr-.012, 'bout'); v.Z['bout'] = v.Z['bout'][:0]
    v.baie(bloc('z', [(-.99, 1.10), (.99, 1.10), (.92, 2.50), (-.92, 2.50)], .20, zf-1.75), 'pare_brise', bord=.05, prof=.006); v.rentre(bloc('z', rect(-.60, .60, 2.62, 2.86), .04, zf-2.2), .012, 'ecran', 'noir', feu='girouette', uv=lambda P: np.stack([(P[:, 0]+.60)/1.20, (P[:, 1]-2.62)/.24], 1))
    f = bloc('z', [(.34, .70), (.36, .84), (.86, .92), (.90, .78)], .05, zf-1.0); v.coupe('peau', f, 'ph'); F = v.zone('ph'); v.pose({'ph': 'optique_noire'}, prof={'ph': .04}); v.Z['ph'] = F; v.pose({'ph': 'verre_clair'}, prof={'ph': .001}, option='opt_avg', verre=('ph',))
    for x, z, fe in ((.48, -.075, 'croisement'), (.66, -.135, 'route')): E.tour([(0, 0), (0, .045), (.02, .045), (.026, .032), (.03, 0)], (x, .80, zf+z-.02), (x, .80, 99), 'led', 16, feu=fe, cotes='gd')
    E.boite((.84, .845, zf-.26), (.07, .06, .04), 'orange', .012, feu='clign_*', cotes='gd'); E.tube([(.40, .725, zf-.055), (.88, .80, zf-.27)], .010, 'rouge', 6, 3, feu='stop', cotes='gd'); E.tube([(.30, 1.16, zf-.055), (-.38, 1.20, zf-.055)], .012, 'noir', 5)
    for s_ in (1, -1): E.boite((s_*1.235, 2.55, zf-1.75), (.07, .09, .16), 'plastique', .02)
    v.baie(flanc(zf-2.35, zf-1.35, 1.12, 2.42, .16), 'avg', bord=.03, mat='verre'); porte_rail(E, v, zf-3.05, .86); flanc_t(v, [(zf-3.60, zf-4.85), (zf-4.92, zr+.12)], 3); essieux_rail(E, (zf-3.35, zf-5.05)); E.boite((0, .34, zf-4.2), (1.7, .22, 3.2), 'dessous', .04); toit_rail(E, zf-2.5, zr+.15, n=1)
    salle(E, zf-2.45, zr, portes=(zf-3.05,)); E.boite((0, 1.62, zf-2.42), (2.2, 2.5, .04), 'ciel', .01); c = poste(E, zf-1.75, .38); v.coupe('peau', lambda P: P[:, 1]-.40, 'bas'); V = finit_rail(E, v, c, places={'avd': [-.55, .95, round(zf-1.9, 3)]}); V.meta['bogies'] = [round(zf-4.2, 3)]; return V
def flanc_t(v, B, o=3, y0=1.02, y1=2.46):
    for i, (a, b) in enumerate(B): v.baie(flanc(b, a, y0, y1, .06), 'v%d' % (o+i % 7), mat='verre_teinte', cadre='laque', bord=.018, prof=.006)
def coupe_bouts(v, zf, zr): v.coupe('peau', lambda P: np.minimum(zf-.012-P[:, 2], P[:, 2]-zr-.012), 'bout'); v.Z['bout'] = v.Z['bout'][:0]
def tram_nacelle(h=None):
    """Caisse suspendue : deux portes doubles de chaque côté, soufflets aux deux bouts."""
    E = Engin('tram_nacelle'); L = 7.10; zf, zr = L/2, -L/2; v = E.coque([(zf, SEC_T), (zr, SEC_T)], 3.24, .28, zf, zr, .10, .036, rz=.02, lisse=(.03, .05)); coupe_bouts(v, zf, zr); P = (1.95, -1.95)
    for z in P: porte_rail(E, v, z)
    flanc_t(v, [(zf-.12, 2.68), (1.22, .03), (-.03, -1.22), (-2.68, zr+.12)], 3); soufflet_rail(E, zf, .24); soufflet_rail(E, zr, -.24); E.boite((0, .30, 0), (1.9, .14, L-.8), 'dessous', .03); toit_rail(E, zf-.25, zr+.25, n=2); salle(E, zf, zr, portes=P); v.coupe('peau', lambda P: P[:, 1]-.40, 'bas'); V = finit_rail(E, v, places={'arg': [.90, .95, 0], 'ard': [-.90, .95, 0], 'debout_1': [.25, 1.35, 1.95], 'debout_2': [-.2, 1.35, -1.95]}); return V
def tram_bogie(h=None):
    """Caisse courte sur bogie, pantographe sur le toit."""
    E = Engin('tram_bogie'); L = 3.70; zf, zr = L/2, -L/2; v = E.coque([(zf, SEC_T), (zr, SEC_T)], 3.24, .28, zf, zr, .10, .034, rz=.02, lisse=(.03, .05)); coupe_bouts(v, zf, zr); flanc_t(v, [(zf-.12, .04), (-.04, zr+.12)], 3); essieux_rail(E, (.85, -.85)); E.boite((0, .34, 0), (1.7, .22, 3.0), 'dessous', .04); salle(E, zf, zr); v.coupe('peau', lambda P: P[:, 1]-.40, 'bas')
    E.boite((0, 3.30, 0), (1.35, .14, 2.9), 'plastique', .03); [E.cyl((x, 3.36, z), (x, 3.52, z), .045, 'plastique_clair', 12) for x in (.45, -.45) for z in (.75, -.35)]; E.boite((0, 3.55, .2), (1.05, .05, 1.35), 'acier', .015)
    for x in (.40, -.40): E.tube([(x*.9, 3.60, .72), (x*.55, 4.42, -.72)], .032, 'acier', 8); E.tube([(x*.55, 4.42, -.72), (x*.8, 5.36, .42)], .024, 'acier', 8)
    E.tube([(-.36, 4.42, -.72), (.36, 4.42, -.72)], .028, 'acier', 8); [E.tube([(-.80, 5.30, z), (-.62, 5.40, z), (.62, 5.40, z), (.80, 5.30, z)], .018, 'noir', 7, 3) for z in (.32, .54)]; E.tube([(-.36, 5.36, .42), (.36, 5.36, .42)], .02, 'acier', 7); return finit_rail(E, v, cibles=(10000, 500, 2800, 620), h=(26000, 1600), places={'arg': [.90, .95, 0]})
SEC_M = [(.78, 1.30), (1.10, 1.43), (2.1, 1.445), (2.9, 1.40), (3.32, 1.20), (3.52, .85)]
def metro_corps(E, L, cabine):
    zf, zr = L/2, -L/2; n = [(y, x*.93) for y, x in SEC_M]; av = [(.78, zf-.12), (1.2, zf), (1.9, zf-.03), (2.9, zf-.26), (3.52, zf-.62)] if cabine else zf
    v = E.coque([(zf, n if cabine else SEC_M), (zf-.7, SEC_M), (zr, SEC_M)], 3.52, .78, av, zr, .12, .045, rz=.10 if cabine else .02, lisse=(.03, .12)); v.coupe('peau', (lambda P: P[:, 2]-zr-.012) if cabine else (lambda P: np.minimum(zf-.012-P[:, 2], P[:, 2]-zr-.012)), 'bout'); F = v.zone('bout'); v.pose({'bout': 'plastique'}); P = (zf-3.55, zf-8.65, zf-13.75) if cabine else (5.1, 0, -5.1)
    for z in P: porte_rail(E, v, z, 1.34, 1.18, 3.06, 1.44, 'orange')
    b = sorted([zf-(1.75 if cabine else .35)]+[p+d for p in P for d in (.80, -.80)]+[zr+.35], reverse=True); flanc_t(v, [(b[i], b[i+1]) for i in range(0, len(b)-1, 2) if b[i]-b[i+1] > .5], 3, 1.92, 2.92)
    for z in (zf-3.0, zr+3.0):  # bogies à pneus : roues porteuses, roues de guidage
        E.boite((0, .52, z), (1.9, .30, 2.9), 'dessous', .05); [(E.cyl((s_*.86, .48, z+d), (s_*1.14, .48, z+d), .48, 'pneu', 26), E.cyl((s_*1.13, .48, z+d), (s_*1.15, .48, z+d), .24, 'acier', 18)) for s_ in (1, -1) for d in (.92, -.92)]
    E.boite((0, .60, 0), (2.3, .42, L-9.4), 'dessous', .05); [E.boite((s_*1.16, .56, z), (.05, .36, 1.5), 'plastique', .01) for s_ in (1, -1) for z in (-1.2, .9)]
    salle(E, zf-(1.7 if cabine else .05), zr, 1.42, 1.16, 3.18, P, (.42, .13, .02), .92); E.boite((0, 2.1, zr+.02), (.95, 1.95, .05), 'ciel', .01); return v, zf, zr
def metro(h=None):
    """Motrice de métro sur pneus, 17,2 m : face vitrée, trois portes doubles."""
    E = Engin('metro'); v, zf, zr = metro_corps(E, 17.2, True); v.baie(bloc('z', [(-1.16, 1.86), (1.16, 1.86), (1.05, 2.92), (-1.05, 2.92)], .14, zf-.9), 'pare_brise', bord=.05, prof=.008); v.rentre(bloc('z', rect(-.55, .55, 3.00, 3.20), .03, zf-1.2), .01, 'ecran', 'noir', feu='girouette', uv=lambda P: np.stack([(P[:, 0]+.55)/1.10, (P[:, 1]-3.0)/.20], 1))
    for x, fe, m in ((1.04, 'croisement', 'led'), (.86, 'stop', 'rouge')): E.tour([(0, 0), (0, .075), (.025, .075), (.032, .055), (.036, 0)], (x, 1.36, zf-.05), (x, 1.36, 99), m, 20, feu=fe, cotes='gd')
    v.baie(flanc(zf-1.35, zf-.55, 1.92, 2.92, .10), 'avg', bord=.03); E.boite((0, 2.2, zf-1.72), (2.7, 2.0, .04), 'plastique', .01); c = poste(E, zf-1.15, 1.18, .35); return finit_rail(E, v, c, 1.72, cibles=(20000, 1100, 4800, 950), h=(48000, 3000), places={'arg': [1.1, 1.75, 0]})
def metro_inter(h=None):
    """Remorque : sans cabine."""
    E = Engin('metro_inter'); v, zf, zr = metro_corps(E, 17.2, False); return finit_rail(E, v, None, 1.72, cibles=(18000, 900, 4400, 900), h=(42000, 2600), places={'arg': [1.1, 1.75, 0]})
def funiculaire(h=None):
    """Voiture de funiculaire, 11,6 m, une cabine à chaque bout, deux portes doubles ; elle roule couchée sur la pente."""
    E = Engin('funiculaire'); L = 11.6; zf, zr = L/2, -L/2; S = [(.55, 1.14), (.95, 1.25), (1.9, 1.26), (2.7, 1.20), (3.02, .98)]; b = lambda z, s_: [(.55, z-s_*.10), (.95, z), (1.6, z-s_*.02), (2.7, z-s_*.22), (3.02, z-s_*.50)]
    v = E.coque([(zf, [(y, x*.94) for y, x in S]), (zf-.6, S), (zr+.6, S), (zr, [(y, x*.94) for y, x in S])], 3.02, .55, b(zf, 1), b(zr, -1), .12, .040, rz=.14, lisse=(.03, .10)); P = (2.25, -2.25)
    for z in P: porte_rail(E, v, z, 1.30, .80, 2.52, 1.25)
    flanc_t(v, [(zf-.45, 3.05), (1.45, .04), (-.04, -1.45), (-3.05, zr+.45)], 3, 1.32, 2.50)
    for s_ in (1, -1): v.baie(bloc('z', [(-1.02, 1.32), (1.02, 1.32), (.94, 2.52), (-.94, 2.52)], .14, L/2-.7, s_), 'pare_brise' if s_ > 0 else 'lunette', bord=.045, prof=.008)
    for x, fe, m in ((.86, 'croisement', 'led'), (.68, 'stop', 'rouge')): E.tour([(0, 0), (0, .070), (.025, .070), (.032, .05), (.036, 0)], (x, 1.02, zf-.03), (x, 1.02, 99), m, 18, feu=fe, cotes='gd')
    essieux_rail(E, (zf-1.9, zf-3.4, zr+3.4, zr+1.9), .52, .30, .10); E.boite((0, .50, 0), (1.9, .20, L-2.2), 'dessous', .04); salle(E, zf-1.3, zr+1.3, 1.24, .80, 2.76, P, (.35, .03, .03), .90); [E.boite((s_*.0, .80+.05, z), (2.3, .04, 1.1), 'plastique', .01) for s_ in (1,) for z in (zf-.75, zr+.75)]; c = poste(E, zf-.95, .82); return finit_rail(E, v, c, 1.12, cibles=(16000, 900, 4200, 850), h=(42000, 2600), places={'arg': [.95, 1.35, 0], 'ard': [-.95, 1.35, 0]})
SEC_R = [(1.02, 1.28), (1.30, 1.42), (2.1, 1.45), (3.05, 1.43), (3.72, 1.24), (4.06, .84)]
def train_corps(E, L, cabine, P):
    zf, zr = L/2, -L/2; n = [(y, x*k) for (y, x), k in zip(SEC_R, (.70, .74, .74, .70, .62, .50))]; m = [(y, x*k) for (y, x), k in zip(SEC_R, (.95, .96, .96, .95, .93, .90))]
    av = [(1.02, zf-.42), (1.5, zf-.03), (2.0, zf), (2.6, zf-.52), (3.4, zf-1.42), (4.06, zf-2.6)] if cabine else zf
    v = E.coque([(zf, n), (zf-1.1, m), (zf-2.6, SEC_R), (zr, SEC_R)] if cabine else [(zf, SEC_R), (zr, SEC_R)], 4.06, 1.02, av, zr, .12, .050, rz=.16 if cabine else .02, lisse=(.03, .12)); v.coupe('peau', (lambda Q: Q[:, 2]-zr-.012) if cabine else (lambda Q: np.minimum(zf-.012-Q[:, 2], Q[:, 2]-zr-.012)), 'bout'); v.pose({'bout': 'plastique'})
    for z in P: porte_rail(E, v, z, 1.44, 1.26, 3.26, 1.47, 'alu')
    b = sorted([zf-(3.4 if cabine else .5)]+[p+d for p in P for d in (.95, -.95)]+[zr+.5], reverse=True); flanc_t(v, [(b[i], b[i+1]) for i in range(0, len(b)-1, 2) if b[i]-b[i+1] > .6], 4, 2.02, 3.00)
    for z in ((zf-4.0, zr+3.2) if cabine else (zf-3.2, zr+3.2)):
        essieux_rail(E, (z+1.25, z-1.25), .76, .46, .13); [(E.boite((s_*.98, .58, z), (.10, .22, 3.0), 'dessous', .03), [E.cyl((s_*1.0, .46, z+d), (s_*1.08, .46, z+d), .14, 'acier', 14) for d in (1.25, -1.25)]) for s_ in (1, -1)]
    E.boite((0, .72, 0), (2.4, .55, L-10.5), 'dessous', .05); [E.boite((0, 4.10, z), (1.5, .22, 2.6), 'plastique_clair', .05) for z in ((zf-6.5, 0, zr+3) if cabine else (5, zr+3.5))]
    salle(E, zf-(3.0 if cabine else .05), zr, 1.42, 1.26, 3.42, P, (.03, .10, .26), .94); return v, zf, zr
def train_tete(h=None):
    """Motrice de train régional, 21,4 m : nez incliné, deux portes doubles."""
    E = Engin('train_tete'); L = 21.4; v, zf, zr = train_corps(E, L, True, (L/2-6.1, -L/2+5.6)); v.baie(bloc('z', [(-.98, 2.42), (.98, 2.42), (.86, 3.34), (-.86, 3.34)], .20, zf-2.4), 'pare_brise', bord=.07, prof=.01); v.baie(flanc(zf-2.95, zf-2.05, 2.10, 2.92, .12), 'avg', bord=.04)
    for x, fe, m in ((.74, 'croisement', 'led'), (.56, 'stop', 'rouge')): E.tour([(0, 0), (0, .085), (.03, .085), (.04, .06), (.045, 0)], (x, 1.62, zf-.10), (x, 1.62, 99), m, 20, feu=fe, cotes='gd')
    E.boite((0, 1.10, zf-.40), (1.5, .30, .5), 'dessous', .06); E.boite((0, 2.3, zf-3.05), (2.7, 2.0, .04), 'plastique', .01); c = poste(E, zf-2.0, 1.28, .0); return finit_rail(E, v, c, 1.86, cibles=(20000, 1100, 4800, 950), h=(46000, 2800), places={'arg': [1.1, 1.85, 0]})
def train_inter(h=None):
    """Voiture intermédiaire, pantographe sur le toit."""
    E = Engin('train_inter'); L = 20.6; v, zf, zr = train_corps(E, L, False, (5.6, -5.6)); d = .62
    for x in (.40, -.40): E.tube([(x*.9, 3.60+d, .72), (x*.55, 4.42+d, -.72)], .032, 'acier', 8); E.tube([(x*.55, 4.42+d, -.72), (x*.8, 5.22+d, .42)], .024, 'acier', 8)
    E.tube([(-.36, 4.42+d, -.72), (.36, 4.42+d, -.72)], .028, 'acier', 8); [E.tube([(-.80, 5.16+d, z), (-.62, 5.26+d, z), (.62, 5.26+d, z), (.80, 5.16+d, z)], .018, 'noir', 7, 3) for z in (.32, .54)]; return finit_rail(E, v, None, 1.86, cibles=(18000, 900, 4400, 900), h=(42000, 2600), places={'arg': [1.1, 1.85, 0]})
RECETTES = {'train_tete': train_tete, 'train_inter': train_inter, 'tram_tete': tram_tete, 'tram_nacelle': tram_nacelle, 'tram_bogie': tram_bogie, 'metro': metro, 'metro_inter': metro_inter, 'funiculaire': funiculaire}
if __name__ == '__main__':
    import sys, time
    n = sys.argv[1]; t = time.time(); V = RECETTES[n](); print('fait', round(time.time()-t, 1)); apercu(n, V, sys.argv[2] if len(sys.argv) > 2 else 'avant|arriere|profil|pres', teinte=(.80, .80, .78)); print(round(time.time()-t, 1), 's')
