"""Recettes des poids lourds : camion porteur, benne à ordures, échelle de pompiers, véhicule d'intervention. Même cabine avancée pour les trois premiers."""
from deuxroues import *
from carrosserie import dehors
def cabine(E, zf, L=1.78, l=2.40, y0=.62, y1=2.86, double=0.0, blanc=False):
    """Cabine avancée : pare-brise droit, calandre large, optiques dans le bouclier, portes, marchepieds. double : longueur de cabine d'équipage en plus."""
    zr = zf-L-double; w = l/2; v = E.coque([(zf, [(y0, w-.03), (1.1, w), (1.7, w-.01), (y1-.25, w-.075), (y1, w-.14)]), (zr, [(y0, w-.03), (1.1, w), (1.7, w-.01), (y1-.25, w-.075), (y1, w-.14)])], [(zf, y1-.05), (zf-.5, y1), (zr, y1)], y0, [(y0, zf-.05), (.85, zf), (1.45, zf-.015), (1.60, zf-.05), (y1-.30, zf-.30), (y1, zf-.46)], zr, .07, .024, rz=.09, lisse=(.03, .05)); av = zf-1.36
    R = .50; arch = lambda P: smax(np.hypot(P[:, 1]-R, P[:, 2]-av)-R-.075, .80-P[:, 0], .02); v.coupe('peau', lambda P: arch(P), 'vide'); v.Z['vide'] = v.Z['vide'][:0]
    f = bloc('z', [(-1.04, 1.60), (1.04, 1.60), (.97, y1-.36), (-.97, y1-.36)], .10, zf-.75); v.baie(f, 'pare_brise', bord=.05, prof=.006); zv = zf-.24
    d = [(zv-.10, .98), (zv, 1.45), (zv-.30, y1-.22), (zf-1.52, y1-.22), (zf-1.52, .98)]; fp = bloc('x', d, .07, .4); fv = bloc('x', [(zv-.12, 1.58), (zv-.33, y1-.34), (zf-1.40, y1-.34), (zf-1.40, 1.58)], .08, .4); v.coupe('peau', fp, 'P'); v.fente('P', lambda P: fp(P)+.004, .006, .02); v.baie(fv, 'av*', piece='porte_av*', bord=.025, src='P')
    if double: q = [(zf-1.62, .98), (zf-1.62, y1-.22), (zf-1.55-double, y1-.22), (zf-1.55-double, .98)]; g = bloc('x', q, .07, .4); v.coupe('peau', g, 'Q'); v.fente('Q', lambda P: g(P)+.004, .006, .02); v.baie(bloc('x', [(zf-1.74, 1.58), (zf-1.74, y1-.34), (zf-1.43-double, y1-.34), (zf-1.43-double, 1.58)], .08, .4), 'ar*', mat='verre_teinte', piece='porte_ar*', bord=.025, src='Q'); v.pose({'Q': 'peinture'}, piece='porte_ar*')
    v.pose({'P': 'peinture'}, piece='porte_av*'); g = bloc('z', [(-.80, 1.02), (.80, 1.02), (.88, 1.50), (-.88, 1.50)], .05, zf-.3); v.rentre(g, .03, 'plastique', 'noir', feu='calandre', uv=lambda P: P[:, :2]); [E.boite((0, y, zf-.008), (1.62, .035, .03), 'satin' if y > 1.4 else 'laque', .012) for y in (1.14, 1.26, 1.38)]
    b = lambda P: np.maximum(P[:, 1]-.94, zf-.55-P[:, 2]); v.coupe('peau', b, 'bouc'); ph = bloc('z', [(.66, .66), (.66, .86), (1.10, .88), (1.13, .70)], .035, zf-.5); v.coupe('bouc', ph, 'ph'); F = v.zone('ph'); v.pose({'ph': 'optique_noire'}, prof={'ph': .05}); v.Z['ph'] = F; v.pose({'ph': 'verre_clair'}, prof={'ph': .001}, option='opt_av*', verre=('ph',)); v.coupe('peau', lambda P: P[:, 1]-.90, 'jupe'); v.pose({'peau': 'peinture', 'bouc': 'plastique' if not blanc else 'blanc', 'jupe': 'plastique'})
    for x, fe in ((.76, 'croisement'), (.90, 'route')): E.tour([(0, 0), (0, .048), (.02, .048), (.026, .034), (.03, 0)], (x, .765, zf-.06), (x, .765, 9), 'led', 16, feu=fe, cotes='gd')
    E.tube([(.70, .84, zf-.022), (1.06, .855, zf-.06)], .010, 'led', 6, feu='jour', cotes='gd'); E.boite((1.055, .775, zf-.075), (.07, .09, .04), 'orange', .012, feu='clign_*', cotes='gd'); E.boite((0, .70, zf-.005), (.62, .16, .02), 'laque', .02); E.V.plaque((0, .72, zf+.012), 1); E.boite((0, .555, zf-.18), (2.1, .12, .30), 'plastique', .04)
    for s_ in (1, -1): E.boite((s_*(w-.06), .60, av+.72), (.22, .05, .36), 'alu', .015); E.boite((s_*(w-.05), .93, av+.70), (.20, .04, .32), 'alu', .012)
    for s_ in (1, -1): E.tube([(s_*(w-.05), 2.42, zf-.36), (s_*(w+.24), 2.40, zf-.14), (s_*(w+.24), 1.75, zf-.14), (s_*(w-.01), 1.68, zf-.20)], .016, 'plastique', 7, 3); E.pose(*boite(s_*(w+.24), 2.13, zf-.17, .20, .42, .09, .035, 3, 1), 'plastique', piece='retro_g' if s_ > 0 else 'retro_d'); E.pose(*boite(s_*(w+.24), 2.13, zf-.218, .165, .37, .008, .02, 2, 1), 'miroir', piece='retro_g' if s_ > 0 else 'retro_d'); E.pose(*boite(s_*(w+.24), 1.80, zf-.17, .19, .17, .09, .035, 2, 1), 'plastique', piece='retro_g' if s_ > 0 else 'retro_d'); E.boite((s_*(w+.012), 1.38, zf-1.40), (.02, .035, .20), 'plastique', .01, piece='porte_avg' if s_ > 0 else 'porte_avd')
    for xa, xb in ((.55, -.05), (-.10, -.70)): E.tube([(xa, 1.57, zf-.03), (xb, 1.72, zf-.075)], .010, 'noir', 5); E.tube([(xb-.35, 1.69, zf-.066), (xb+.32, 1.74, zf-.083)], .007, 'noir', 5)
    E.boite((0, y1-.06, zf-.62), (1.9, .05, .36), 'laque', .02); [E.boite((x, y1-.02, zf-.52), (.10, .05, .06), 'orange', .015, feu='fanal') for x in (-.8, -.27, .27, .8)]
    # intérieur
    E.boite((0, 1.07, (zf+zr)/2-.05), (l-.20, .05, L+double-.35), 'plastique', .015); E.coque([(zf-.16, [(1.1, w-.13), (1.5, w-.14)]), (zf-.62, [(1.1, w-.13), (1.5, w-.14)])], [(zf-.1, 1.52), (zf-.4, 1.56), (zf-.62, 1.44)], 1.08, zf-.14, [(1.1, zf-.45), (1.5, zf-.62)], .05, .03).pose({'peau': 'plastique'}); [E.siege(x, 1.36, zf-1.22, 1.05, couleur=(.04, .045, .06)) for x in (.62, -.62)]; mains = E.barre_volant((.62, 1.70, zf-.72), 58); E.tube([(.62, 1.66, zf-.69), (.62, 1.30, zf-.52)], .035, 'plastique', 8); E.cadre((.62, 1.545, zf-.60), (.19, 0, 0), (0, .06, .035), 'ecran', 'compteur'); E.boite((0, y1-.45, zr+.07), (l-.24, 1.3, .03), 'ciel', .01)
    if double: [E.siege(x, 1.36, zr+.42, 1.0, couleur=(.04, .045, .06)) for x in (.75, .25, -.25, -.75)]
    for q, g_ in ((1, 'g'), (-1, 'd')): E.V.articule('porte_av'+g_, (q*(w-.05), 1.6, zv-.02), (0, 1, 0), -q*1.15); double and E.V.articule('porte_ar'+g_, (q*(w-.05), 1.6, zf-1.64), (0, 1, 0), -q*1.15); E.V.articule('retro_'+g_, (q*w, 2.1, zf-.25), (0, 1, 0), .6)
    return dict(av=av, zr=zr, cond=dict(posture='assis', bassin=[.62, 1.46, round(zf-1.20, 3)], dossier=10, mains=mains, volant=[.62, 1.70, round(zf-.72, 3)], incl_volant=58, pieds=[[.72, 1.12, round(zf-.55, 3)], [.52, 1.12, round(zf-.55, 3)]], yeux=[.62, 2.16, round(zf-1.10, 3)]))
def chassis(E, za, zb, y=.86, larg=.42):
    for s_ in (1, -1): E.boite((s_*larg, y, (za+zb)/2), (.08, .24, za-zb), 'laque', .01)
    for z in np.arange(zb+.4, za-.3, 1.1): E.boite((0, y, z), (2*larg, .12, .10), 'laque', .01)
def arriere(E, z, w=1.14, y=.86, feux=True):
    """Traverse arrière, blocs de feux, plaque, barre anti-encastrement."""
    E.boite((0, y, z+.03), (2*w+.10, .16, .06), 'laque', .015); E.boite((0, .52, z+.12), (2*w, .11, .07), 'alu', .015); [E.boite((s_*.55, .68, z+.15), (.07, .34, .07), 'laque', .01) for s_ in (1, -1)]
    if feux:
        for s_, g in ((1, 'g'), (-1, 'd')): E.boite((s_*(w-.18), y, z-.012), (.42, .13, .03), 'laque', .015); E.boite((s_*(w-.07), y, z-.028), (.12, .10, .02), 'rouge', .010, feu='arriere'); E.boite((s_*(w-.20), y, z-.028), (.11, .10, .02), 'orange', .010, feu='clign_'+g); E.boite((s_*(w-.32), y, z-.028), (.10, .10, .02), 'blanc', .010, feu='recul')
    E.V.plaque((0, y, z-.006), -1)
def flancs_bas(E, za, zb, w=1.18):
    """Protections latérales, réservoir, coffre à batteries."""
    for s_ in (1, -1): [E.boite((s_*w, yy, (za+zb)/2), (.03, .10, za-zb), 'alu', .008) for yy in (.52, .82)]; [E.boite((s_*(w-.04), .67, z), (.04, .42, .06), 'laque', .008) for z in (za-.12, (za+zb)/2, zb+.12)]
    E.cyl((.80, .74, za-.25), (.80, .74, za-1.35), .30, 'alu', 26, ch=.03); [E.tour([(0, .304), (.06, .304)], (.80, .74, z), (.80, .74, z-1), 'laque', 26) for z in (za-.45, za-1.05)]; E.boite((-.82, .72, za-.62), (.50, .46, .85), 'plastique', .03)
def finit_lourd(E, zf, zr, cond, pl, **k):
    V = E.V; r = {q: k.pop(q) for q in ('cibles', 'cible_h') if q in k}; E.fiche(cond, None, places=pl, **k); V.articule('pc_av', (0, .6, zf-.3), (0, 0, 1), .15) if 'pc_av' in V.lots else None; V.regl = dict(dict(cibles=(17000, 500, 4200, 900), cible_h=(46000, 1500), tourne=False), **r); return V
def camion(h=None):
    """Porteur à caisse fermée : déflecteur, caisse à montants d'aluminium, portes arrière à crémones."""
    E = Engin('camion'); zf, zb = 4.15, -4.10; c = cabine(E, zf); za = c['av']; zr = -1.75; E.roues([za, zr], .99, .50, .295, 'camion', .58, (zr,)); E.cuves([za], .99, .50, .295, x1=1.17); chassis(E, za+.5, zb+.05); arriere(E, zb); flancs_bas(E, za-.85, zr+.75); y0, y1, w, z1 = 1.16, 3.62, 1.25, c['zr']-.13
    v = E.coque([(z1, [(y0, w), (y1, w)]), (zb, [(y0, w), (y1, w)])], y1, y0, z1, zb, .025, .045); b = bloc('z', rect(-1.20, 1.20, y0+.06, y1-.07), .02, -zb-.2, -1); v.coupe('peau', b, 'P'); v.pose({'peau': 'peinture'}); v.pose({'P': 'peinture'}, piece='battant_*')
    for x in (1.235, -1.235): [E.boite((x, (y0+y1)/2, z), (.06, y1-y0+.01, .07), 'alu', .012) for z in (z1-.03, zb+.03)]; [E.boite((x, y, (z1+zb)/2), (.05, .07, z1-zb), 'alu', .012) for y in (y0+.02, y1-.03)]
    for z in np.linspace(z1-.65, zb+.65, 8): [E.boite((s_*1.250, (y0+y1)/2, z), (.016, y1-y0-.14, .035), 'peinture', .004, n=1) for s_ in (1, -1)]
    for s_, g in ((1, 'g'), (-1, 'd')):
        with E.dans('battant_'+g): [E.tube([(s_*x, y0+.02, zb-.03), (s_*x, y1-.05, zb-.03)], .017, 'satin', 7) for x in (.20, .85)]; [E.boite((s_*.52, y, zb-.03), (.62, .03, .03), 'satin', .01) for y in (1.72,)]; [E.boite((s_*x, y, zb-.03), (.09, .05, .05), 'satin', .012) for x in (.20, .85) for y in (y0+.10, 2.4, y1-.15)]
        E.V.articule('battant_'+g, (s_*1.21, 2.4, zb), (0, 1, 0), s_*1.9)
    d = E.coque([(zf-.55, [(2.84, .55), (3.4, .60)]), (zf-1.78, [(2.84, 1.05), (3.55, 1.02)])], [(zf-.5, 2.92), (zf-.9, 3.12), (zf-1.4, 3.42), (zf-1.8, 3.54)], 2.82, zf-.55, zf-1.80, .05, .03); d.pose({'peau': 'peinture'}); E.boite((0, 1.18, (z1+zb)/2), (2.3, .03, z1-zb-.1), 'bois', .005, couleur=(.16, .10, .05)); [E.boite((x, 1.62+.0*q, z), (.9, .82, .9), 'bois', .012, couleur=(.30, .19, .09)) for q, (x, z) in enumerate(((.55, 1.2), (-.5, .9), (.4, -.6), (-.6, -2.3)))]
    return finit_lourd(E, zf, zb, c['cond'], {'avd': [-.62, 1.46, zf-1.2]})
def benne(h=None):
    """Benne à ordures : caisse bombée, trémie arrière, lève-conteneurs, marchepieds des ripeurs, gyrophares."""
    E = Engin('benne'); zf, zb = 4.05, -4.35; c = cabine(E, zf); za = c['av']; zr = -1.55; E.roues([za, zr], .99, .50, .295, 'camion', .58, (zr,)); E.cuves([za], .99, .50, .295, x1=1.17); chassis(E, za+.5, -2.6); flancs_bas(E, za-.85, zr+.75); w = 1.22; y1 = 3.18; z1 = c['zr']-.12
    v = E.coque([(z1, [(1.12, w-.05), (1.9, w), (2.9, w-.03), (y1, w-.12)]), (-2.35, [(1.12, w-.05), (1.9, w), (2.9, w-.03), (y1, w-.12)])], y1, 1.10, z1, -2.35, .09, .045); v.pose({'peau': 'peinture'}); [E.tube([(s_*(w-.02), 1.16, z), (s_*(w+.015), 2.0, z), (s_*(w-.02), 2.95, z), (s_*(w-.20), y1+.01, z)], .035, 'peinture', 6, 4) for z in np.linspace(z1-.35, -2.05, 5) for s_ in (1, -1)]
    with E.dans('mobile1'):
        t = E.coque([(-2.38, [(.95, w), (2.0, w+.01), (3.1, w-.05)]), (-4.30, [(.95, w), (2.0, w+.01), (3.1, w-.05)])], [(-2.38, 3.20), (-2.9, 3.18), (-3.6, 2.75), (-4.3, 1.95)], [(-2.38, 1.08), (-3.0, .92), (-4.3, .92)], -2.38, [(.92, -4.05), (1.35, -4.32), (1.9, -4.22), (3.2, -2.9)], .06, .045, plus=lambda d, x, y, z: smax(d, -smax(smax(x-1.04, 1.12+.25*np.maximum(-3.4-z, 0)-y, .05), smax(z+3.35, y-2.30, .05), .06), .02)); t.coupe('peau', lambda P: np.maximum.reduce([np.abs(P[:, 0])-1.05, P[:, 2]+3.32, P[:, 1]-2.33, 1.05-P[:, 1]]), 'cuve'); t.pose({'peau': 'peinture', 'cuve': 'acier'}); [E.boite((s_*(w+.01), 1.9, -3.25), (.035, 1.6, .10), 'acier', .01, (('x', -28),)) for s_ in (1, -1)]
        E.boite((0, 1.26, -4.36), (1.9, .16, .06), 'acier', .02); [E.boite((x, 1.42, -4.38), (.05, .22, .05), 'orange', .01) for x in np.linspace(-.85, .85, 9)]; [E.tube([(s_*.98, 1.55, -4.12), (s_*.98, 1.30, -4.40)], .03, 'satin', 8) for s_ in (1, -1)]
        for s_, g in ((1, 'g'), (-1, 'd')): E.boite((s_*1.06, 1.02, -4.20), (.26, .20, .04), 'laque', .02); E.boite((s_*1.13, 1.02, -4.225), (.10, .12, .02), 'rouge', .01, feu='arriere'); E.boite((s_*1.0, 1.02, -4.225), (.09, .12, .02), 'orange', .01, feu='clign_'+g); E.boite((s_*.98, 2.52, -3.86), (.16, .10, .10), 'orange', .02, feu='gyro_orange'); E.tube([(s_*1.27, 1.35, -3.95), (s_*1.33, 1.45, -4.02), (s_*1.33, 1.95, -3.95), (s_*1.27, 2.05, -3.85)], .016, 'satin', 7, 3); E.boite((s_*1.02, .48, -4.25), (.46, .035, .34), 'alu', .012); E.boite((s_*1.02, .70, -4.10), (.05, .46, .05), 'laque', .01)
        E.boite((0, 2.62, -3.80), (.9, .16, .02), 'blanc', .01, (('x', 32),)); E.boite((0, 1.04, -4.30), (.62, .20, .10), 'laque', .02); E.V.plaque((0, 1.04, -4.36), -1)
    E.V.articule('mobile1', (0, 3.15, -2.38), (1, 0, 0), 1.0); E.boite((0, 2.98, zf-1.1), (1.3, .10, .20), 'orange', .04, feu='gyro_orange', n=3); E.boite((0, .55, -2.6), (2.1, .10, .10), 'alu', .015)
    return finit_lourd(E, zf, zb, c['cond'], {'avd': [-.62, 1.46, zf-1.2], 'arg': [1.02, .50, -4.25], 'ard': [-1.02, .50, -4.25]}, cible_h=(48000, 1500))
def echelle(h=None):
    """Grande échelle de pompiers : cabine d'équipage, coffres à rideaux, tourelle, échelle à quatre plans et nacelle (« mobile1 » : lever l'échelle)."""
    E = Engin('echelle'); zf, zb = 4.55, -4.35; c = cabine(E, zf, double=1.15, blanc=True); za = c['av']; zr = -1.75; E.roues([za, zr], .99, .50, .295, 'camion', .58, (zr,)); E.cuves([za, zr], .99, .50, .295, x1=1.17); chassis(E, za+.5, zb+.05); arriere(E, zb, 1.14, .80); z1 = c['zr']-.06
    arch = lambda d, x, y, z: smax(d, -smax(np.hypot(y-.5, z-zr)-.60, .72-x, .02), .01); v = E.coque([(z1, [(.72, 1.18), (1.9, 1.18)]), (zb, [(.72, 1.18), (1.9, 1.18)])], 1.92, .62, z1, zb, .03, .035, plus=arch)
    for a, b in ((z1-.12, z1-1.05), (z1-1.15, z1-2.05), (zr+.62, zr+.70), (zr-.72, zb+.14)):
        if a-b > .3: v.rentre(bloc('x', rect(b, a, .84, 1.76), .02, .5), .02, 'satin', 'laque'); [E.boite((1.163, y, (a+b)/2), (.006, .010, a-b-.05), 'acier', .001, cotes='gd', n=0) for y in np.linspace(.92, 1.70, 11)]; E.boite((1.172, .90, (a+b)/2), (.02, .03, .30), 'alu', .008, cotes='gd')
    v.pose({'peau': 'peinture'}); E.boite((0, 1.935, (z1+zb)/2), (2.30, .02, z1-zb-.06), 'alu', .005); [E.tube([(s_*1.13, 1.93, z1-.1), (s_*1.13, 2.14, z1-.15), (s_*1.13, 2.14, zb+.7), (s_*1.13, 1.93, zb+.65)], .018, 'alu', 7) for s_ in (1, -1)]
    zt = -2.35; E.cyl((0, 1.92, zt), (0, 2.12, zt), .78, 'laque', 34, ch=.02); E.cyl((0, 2.12, zt), (0, 2.26, zt), .62, 'peinture', 30, ch=.02); [E.boite((s_*.48, 2.55, zt), (.12, .85, .80), 'peinture', .04) for s_ in (1, -1)]; E.boite((.86, 2.42, zt+.15), (.52, .10, .52), 'cuir', .04); E.boite((.86, 2.70, zt-.10), (.50, .50, .08), 'cuir', .04); E.boite((.86, 2.66, zt+.56), (.44, .30, .16), 'plastique', .03)
    with E.dans('mobile1'):
        for i, (w, y, a, b) in enumerate(((.42, 2.86, zt-.85, zf-.60), (.35, 2.93, zt-.55, zf-.28), (.28, 3.0, zt-.25, zf+.0), (.21, 3.07, zt+.0, zf+.25))):
            for s_ in (1, -1): E.boite((s_*w, y, (a+b)/2), (.045, .09, b-a), 'alu', .008); E.tube([(s_*w, y+.34, a+.25), (s_*w, y+.34, b-.25)], .020, 'alu', 6); z = np.arange(a+.25, b-.3, .75); [E.tube([(s_*w, y+.03, q), (s_*w, y+.33, q+.375)], .013, 'alu', 5) for q in z]; [E.tube([(s_*w, y+.33, q+.375), (s_*w, y+.03, q+.75)], .013, 'alu', 5) for q in z if q+.75 < b]
            [E.tube([(-w, y, q), (w, y, q)], .016, 'alu', 6) for q in np.arange(a+.2, b-.1, .33)]
        for yy in (2.75, 3.75): E.tube([(.55, yy, zf+.30), (.55, yy, zf+1.05), (-.55, yy, zf+1.05), (-.55, yy, zf+.30)], .022, 'peinture' if yy < 3 else 'satin', 7, ferme=True)
        [E.tube([(x, 2.75, z), (x, 3.75, z)], .018, 'satin', 6) for x in (.55, -.55) for z in (zf+.30, zf+1.05)]; E.boite((0, 2.74, zf+.67), (1.10, .04, .76), 'alu', .01); E.boite((0, 3.05, zf+1.06), (1.08, .50, .02), 'peinture', .006); [E.tube([(s_*.36, 2.75, zt+.30), (s_*.36, 2.45, zt+1.55)], .05, 'satin', 10) for s_ in (1, -1)]
    E.V.articule('mobile1', (0, 2.80, zt-.45), (1, 0, 0), -1.2)
    for x, f in ((.62, 'gyro_a'), (-.62, 'gyro_b')): E.boite((x, 2.93, zf-.80), (.62, .12, .26), 'laque', .04, feu=f, couleur=(.01, .04, .55), n=3); E.boite((x, 2.02, zb+.10), (.22, .14, .14), 'laque', .04, feu=f, couleur=(.01, .04, .55), n=3)
    [E.boite((s_*1.0, .36, z), (.42, .10, .30), 'alu', .02) for s_ in (1, -1) for z in (z1-1.6, zb+.35)]
    return finit_lourd(E, zf, zb, c['cond'], {'avd': [-.62, 1.46, zf-1.2], 'arg': [.75, 1.46, c['zr']+.42], 'ard': [-.75, 1.46, c['zr']+.42]}, cibles=(21000, 600, 5200, 1000), cible_h=(56000, 1600))
def intervention(h=None):
    """Véhicule d'intervention blindé : caisse à pans, petites glaces épaisses grillagées, pare-buffles, échelle, trappe de toit."""
    E = Engin('intervention'); zf, zb = 3.05, -3.05; za, zr = 1.98, -1.72; E.roues([za, zr], .94, .52, .33, 'camion', .58); E.cuves([za, zr], .94, .52, .33, x1=1.17); arch = lambda d, x, y, z: smax(d, -smax(np.minimum(np.hypot(y-.52, z-za), np.hypot(y-.52, z-zr))-.63, .62-x, .02), .01)
    v = E.coque([(zf, [(.62, 1.02), (1.35, 1.12), (1.5, 1.10), (2.72, .90)]), (1.6, [(.62, 1.10), (1.40, 1.21), (1.55, 1.19), (2.72, .97)]), (zb, [(.62, 1.10), (1.40, 1.21), (1.55, 1.19), (2.72, .97)])], [(zf, 1.62), (2.15, 1.72), (2.02, 1.80), (1.30, 2.66), (.9, 2.74), (zb, 2.74)], [(zf, .74), (2.6, .62), (zb, .62)], [(.62, zf-.18), (1.0, zf), (1.45, zf-.02), (1.7, zf-.25)], [(.62, zb+.10), (1.2, zb), (2.74, zb+.10)], .018, .026, rz=.022, lisse=(.015, .02), plus=arch)
    f = lambda P: np.maximum.reduce([Trace([(-.86, 1.86), (.86, 1.86), (.78, 2.54), (-.78, 2.54)], .04)(P[:, 0], P[:, 1]), 1.05-P[:, 2]]); v.baie(f, 'pare_brise', mat='verre_teinte', bord=.07, prof=.02, cadre='laque'); E.boite((0, 2.20, 1.70), (.07, .85, .05), 'laque', .01, (('x', -40),))
    for a, b, o, pc in ((1.42, .72, 'av*', 'porte_av*'), (-.25, -.80, 'c*', None), (-1.35, -1.90, 'v1', None)): d = [(a+.0, 1.75), (a-.22 if pc else a, 2.40), (b, 2.40), (b, 1.75)]; g = bloc('x', d, .03, .4); v.baie(g, o, mat='verre_teinte', piece=pc if pc else None, bord=.06, prof=.02, cadre='laque')
    q = bloc('x', [(1.62, .78), (1.62, 1.70), (1.22, 2.52), (.62, 2.52), (.62, .78)], .04, .4); v.coupe('peau', q, 'P'); v.fente('P', lambda P: q(P)+.004, .008, .02); v.pose({'P': 'peinture'}, piece='porte_av*'); b = bloc('z', rect(-.62, .62, .86, 2.52), .04, -zb-.35, -1); v.coupe('peau', b, 'B'); v.fente('B', lambda P: b(P)+.004, .008, .02); v.pose({'B': 'peinture'}, piece='coffre')
    v.rentre(bloc('z', rect(-.55, .55, 1.02, 1.42), .03, zf-.35), .04, 'plastique', 'noir', feu='calandre', uv=lambda P: P[:, :2]); v.coupe('peau', lambda P: P[:, 1]-.80, 'bas'); v.pose({'peau': 'peinture', 'bas': 'plastique'})
    for s_, g in ((1, 'g'), (-1, 'd')): E.feu_rond((s_*.80, 1.20, zf-.005), .11, .06, jour=True); E.boite((s_*.98, 1.42, zf-.12), (.12, .07, .06), 'orange', .015, feu='clign_'+g); E.boite((s_*1.0, 1.0, zb-.01), (.13, .36, .04), 'laque', .015); E.boite((s_*1.0, 1.10, zb-.03), (.09, .11, .02), 'rouge', .01, feu='arriere'); E.boite((s_*1.0, .96, zb-.03), (.09, .10, .02), 'orange', .01, feu='clign_'+g); E.pose(*boite(s_*1.36, 1.98, 1.66, .16, .30, .07, .03, 2, 1), 'plastique', piece='retro_'+g); E.pose(*boite(s_*1.36, 1.98, 1.622, .13, .26, .006, .02, 1, 1), 'miroir', piece='retro_'+g); E.tube([(s_*1.10, 1.85, 1.62), (s_*1.34, 1.95, 1.68)], .014, 'laque', 6); E.boite((s_*1.12, .66, 1.0), (.26, .05, .75), 'acier', .015); E.V.articule('retro_'+g, (s_*1.1, 1.9, 1.6), (0, 1, 0), .6)
    E.tube([(-1.0, .78, zf+.10), (-.72, .72, zf+.24), (.72, .72, zf+.24), (1.0, .78, zf+.10)], .055, 'laque', 10, 3); E.tube([(-.62, .74, zf+.24), (-.62, 1.46, zf+.20), (.62, 1.46, zf+.20), (.62, .74, zf+.24)], .042, 'laque', 9); [E.tube([(x, .74, zf+.24), (x, 1.46, zf+.20)], .030, 'laque', 8) for x in (-.2, .2)]; E.boite((0, .74, zf+.05), (2.0, .26, .16), 'laque', .03)
    for x, f in ((.55, 'gyro_a'), (-.55, 'gyro_b')): E.boite((x, 2.82, 1.05), (.52, .11, .22), 'laque', .035, feu=f, couleur=(.01, .04, .55), n=3)
    E.cyl((0, 2.73, -.55), (0, 2.83, -.55), .36, 'peinture', 26, ch=.02); E.boite((0, 2.85, -.55), (.40, .03, .06), 'laque', .01); [E.boite((x, 2.80, .55), (.16, .12, .10), 'laque', .02) for x in (.35, -.35)]; [E.boite((x, 2.80, .605), (.13, .10, .01), 'led', .02, feu='route') for x in (.35, -.35)]; [E.tube([(s_*.66, .55, zb-.06), (s_*.66, 2.60, zb+.02), (s_*.60, 2.80, zb+.25)], .016, 'laque', 6, 3) for s_ in ()]; [E.boite((0, y, zb-.10), (1.6, .05, .22), 'acier', .015) for y in (.60,)]; E.V.plaque((-.80, 1.55, zb-.012), -1, l=.30, h=.14); E.V.plaque((0, .76, zf+.145), 1)
    # poste de conduite, banquettes
    E.boite((0, .92, -.4), (2.0, .05, 5.0), 'plastique', .01); E.boite((0, 1.52, 1.62), (1.9, .50, .50), 'plastique', .05); [E.siege(x, 1.22, .92, 1.05, couleur=(.03, .03, .035)) for x in (.52, -.52)]; mains = E.barre_volant((.52, 1.72, 1.36), 50, .21); [E.boite((s_*.72, 1.30, -1.5), (.42, .10, 2.4), 'tissu', .03, couleur=(.03, .03, .035)) for s_ in (1, -1)]; [E.boite((s_*.95, 1.70, -1.5), (.08, .60, 2.4), 'tissu', .03, couleur=(.03, .03, .035)) for s_ in (1, -1)]
    for s_, g in ((1, 'g'), (-1, 'd')): E.V.articule('porte_av'+g, (s_*1.12, 1.6, 1.60), (0, 1, 0), -s_*1.15)
    E.V.articule('coffre', (.62, 1.6, zb+.03), (0, 1, 0), 1.9)
    return finit_lourd(E, zf, zb, dict(posture='assis', bassin=[.52, 1.32, .94], dossier=10, mains=mains, volant=[.52, 1.72, 1.36], incl_volant=50, pieds=[[.62, .98, 1.52], [.42, .98, 1.52]], yeux=[.52, 2.02, 1.04]), {'avd': [-.52, 1.32, .94], 'arg': [.70, 1.36, -.8], 'ard': [-.70, 1.36, -.8]}, cible_h=(48000, 1600))
def marche(h=None):
    """Camion-magasin de marché : cabine courte, caisse claire, grand volet relevé côté trottoir (« mobile1 »), tablette (« mobile2 »), vitrine garnie, étagères, balance, saucissons pendus."""
    E = Engin('marche'); zf, zb = 3.05, -3.02; c = cabine(E, zf, 1.60, 2.20, .60, 2.56); za = c['av']; zr = -1.70; E.roues([za, zr], .90, .50, .27, 'camion', .58, (zr,)); E.cuves([za], .90, .50, .27, x1=1.07); chassis(E, za+.5, zb+.05); arriere(E, zb, 1.04); y0, y1, w, z1 = 1.10, 3.04, 1.10, c['zr']-.10; zo, zp = z1-.36, zb+.36; zm, lo = (zo+zp)/2, zo-zp; ym = (y0+y1)/2; oy0, oy1 = 1.98-.60, 2.70
    b = E.boite; pe = 'peinture'; b((w-.02, ym, (z1+zb)/2), (.045, y1-y0, z1-zb), pe, .012); b((0, ym, z1-.02), (2*w-.04, y1-y0, .045), pe, .012); b((0, ym, zb+.02), (2*w-.04, y1-y0, .045), pe, .012); b((0, y1-.02, (z1+zb)/2), (2*w-.02, .05, z1-zb), pe, .016); b((0, y0-.02, (z1+zb)/2), (2*w-.06, .06, z1-zb-.02), 'plastique', .01)
    b((-w+.02, (y0+oy0)/2, (z1+zb)/2), (.045, oy0-y0, z1-zb), pe, .012); b((-w+.02, (oy1+y1)/2, (z1+zb)/2), (.045, y1-oy1, z1-zb), pe, .012); [b((-w+.02, (oy0+oy1)/2, z), (.045, oy1-oy0, .36), pe, .008) for z in (z1-.18, zb+.18)]
    for x in (w-.005, -w+.005): [b((x, ym, z), (.05, y1-y0+.01, .05), 'alu', .012) for z in (z1-.02, zb+.02)]; [b((x, y, (z1+zb)/2), (.04, .05, z1-zb), 'alu', .010) for y in (y0+.01, y1-.02)]
    b((w+.004, 1.62, (z1+zb)/2), (.008, .20, z1-zb-.12), 'toile2', .002, n=1, option='toit'); [E.tube([(s_*.30, y0+.05, zb-.012), (s_*.30, y1-.12, zb-.012)], .012, 'satin', 6) for s_ in (1, -1)]; b((.52, 2.0, zb-.010), (.05, .16, .03), 'satin', .01)
    # volet : charnière en haut, bandes de couleur dessous, vérins
    with E.dans('mobile1'):
        b((-w+.005, (oy0+oy1)/2, zm), (.035, oy1-oy0+.05, lo+.06), pe, .010); n = 9
        for i in range(n): b((-w+.028, (oy0+oy1)/2, zp+lo*(i+.5)/n), (.006, oy1-oy0-.02, lo/n), 'toile2' if i % 2 else 'toile', .001, n=1, option='toit' if i % 2 else 0)
        [E.tube([(-w+.05, oy1-.10, z), (-w+.05, oy0+.45, z)], .012, 'satin', 6) for z in (zo-.05, zp+.05)]
    E.V.articule('mobile1', (-w+.01, oy1+.02, zm), (0, 0, 1), -1.72)
    with E.dans('mobile2'): b((-w-.022, oy0-.17, zm), (.022, .32, lo), 'alu', .008); [b((-w-.036, oy0-.20, z), (.012, .22, .03), 'satin', .003) for z in np.linspace(zp+.3, zo-.3, 4)]
    E.V.articule('mobile2', (-w-.012, oy0-.01, zm), (0, 0, 1), -1.55)
    # comptoir et vitrine
    b((-.74, (y0+1.62)/2, zm), (.52, 1.62-y0, lo-.04), 'blanc', .012); b((-.74, 1.635, zm), (.56, .03, lo), 'satin', .008); E.pose(*boite(-.985, 1.80, zm, .012, .32, lo-.06, .003, 1, 1), 'verre_clair', verre=True); b((-.80, 1.965, zm), (.38, .014, lo-.06), 'satin', .003); [b((-.80, 1.80, z), (.36, .31, .012), 'satin', .003) for z in (zo-.04, zm, zp+.04)]
    g = np.random.default_rng(7); K = [(.80, .62, .24), (.86, .74, .45), (.72, .42, .10), (.90, .86, .74), (.62, .30, .12), (.55, .50, .42)]
    for i, z in enumerate(np.arange(zp+.16, zo-.12, .235)): # meules, tommes et pavés
        for x in (-.88, -.64):
            r, e, k = g.uniform(.062, .100), g.uniform(.045, .085), K[g.integers(len(K))]
            if g.random() < .72: E.tour([(0, 0), (0, r-.008), (.008, r), (e-.008, r), (e, r-.008), (e, 0)], (x, 1.652, z), (x, 9, z), 'toile', 18, couleur=k)
            else: b((x, 1.652+e/2, z), (.14, e, .17), 'toile', .012, couleur=k)
            b((x-.02, 1.652+e+.035, z+.02), (.004, .05, .07), 'blanc', .001, n=1)
    b((-.72, 2.04, zp+.42), (.26, .10, .30), 'alu', .02); b((-.72, 2.17, zp+.34), (.05, .16, .22), 'laque', .01); b((-.70, 2.02, zo-.35), (.24, .05, .34), 'bois', .01)
    # fond : étagères, bocaux, caisses de fruits, saucissons
    for y in (1.62, 2.02, 2.42): b((w-.20, y, zm), (.32, .022, lo+.1), 'bois', .005, couleur=(.34, .21, .11))
    for y in (1.62, 2.02, 2.42):
        z = zp+.05
        while z < zo-.05:
            if g.random() < .45: k = [(.30, .06, .03), (.55, .33, .05), (.10, .16, .05), (.42, .10, .02), (.65, .55, .30)][g.integers(5)]; [E.cyl((w-.24+.10*q, y+.012, z), (w-.24+.10*q, y+.012+g.uniform(.12, .17), z), .040, 'toile', 10, couleur=k) for q in (0, 1)]; z += .098
            else: k = [(.45, .02, .015), (.16, .30, .03), (.70, .30, .02), (.62, .48, .04), (.22, .05, .16)][g.integers(5)]; b((w-.20, y+.055, z+.14), (.28, .085, .27), 'bois', .006, couleur=(.46, .30, .16)); [E.tour([(.040*(1-np.cos(t)), .040*np.sin(t)) for t in np.linspace(0, np.pi, 6)], (w-.29+.085*(q//3), y+.072, z+.055+.085*(q % 3)), (w-.29+.085*(q//3), 9, z+.055+.085*(q % 3)), 'toile', 8, couleur=k) for q in range(9) if g.random() < .9]; z += .31
    E.tube([(.10, 2.80, zp+.1), (.10, 2.80, zo-.1)], .010, 'satin', 6); [E.tube([(.10, 2.79, z), (.10, 2.70, z), (.10+g.uniform(-.01, .01), 2.70-g.uniform(.22, .30), z)], [.003, .020, .022], 'toile', 8, couleur=(.16, .035, .02) if g.random() < .6 else (.30, .12, .06)) for z in np.arange(zp+.2, zo-.15, .115)]
    b((0, 2.97, zm), (.10, .03, lo-.3), 'blanc', .006, feu='plafond'); b((0, 1.12, zm), (2*w-.12, .02, z1-zb-.12), 'plastique_clair', .004)
    return finit_lourd(E, zf, zb, c['cond'], {'avd': [-.55, 1.46, zf-1.1], 'debout_1': [.08, y0+.94, zm+.55], 'debout_2': [.06, y0+.94, zm-.75]}, cibles=(19000, 700, 4200, 850), cible_h=(48000, 2000))
RECETTES = {'marche': marche, 'camion': camion, 'benne': benne, 'echelle': echelle, 'intervention': intervention}
if __name__ == '__main__':
    import sys, time
    n = sys.argv[1]; t = time.time(); V = RECETTES[n](); print('fait', round(time.time()-t, 1)); apercu(n, V, sys.argv[2] if len(sys.argv) > 2 else 'avant|arriere|profil|pres', teinte=eval(sys.argv[3]) if len(sys.argv) > 3 else (.80, .80, .78)); print(round(time.time()-t, 1), 's')
