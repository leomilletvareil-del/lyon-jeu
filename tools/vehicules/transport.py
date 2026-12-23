"""Recettes des transports en commun sur pneus : autobus, trolleybus articulé (deux caisses, la seconde suit la première). Portes à droite (x < 0)."""
from deuxroues import *
from carrosserie import dehors
H0, H1 = .33, 3.08
def caisse_bus(E, zf, zr, avant=True, arriere=True, essieux=(), h=.038):
    """Caisse longue maillée d'un bloc (gauche et droite diffèrent). avant, arriere : vraie face ; sinon coupe franche côté soufflet."""
    w = 1.265; sec = [(y0, x) for y0, x in ((H0, w-.05), (.62, w), (1.6, w), (2.55, w-.022), (H1, w-.085))]; av = [(H0, zf-.10), (.75, zf), (1.25, zf-.01), (2.55, zf-.17), (H1, zf-.36)] if avant else zf; ar = [(H0, zr+.06), (.8, zr), (2.6, zr+.05), (H1, zr+.16)] if arriere else zr
    arch = lambda d, x, y, z: smax(d, -smax(np.minimum.reduce([np.hypot(y-.48, z-e) for e in essieux])-.585, .70-x, .02), .012); v = E.coque([(zf, sec), (zr, sec)], [(zf, H1-.03), (zf-.5, H1), (zr, H1)], H0, av, ar, .11, h, rz=.10, lisse=(.03, .05), plus=arch, moitie=False)
    if not avant: v.coupe('peau', lambda P: zf-.012-P[:, 2], 'bout'); v.Z['bout'] = v.Z['bout'][:0]
    if not arriere: v.coupe('peau', lambda P: P[:, 2]-zr-.012, 'bout'); v.Z['bout'] = v.Z['bout'][:0]
    return v
def cote(sens, z0, z1, y0, y1, r=.06): return bloc('x', rect(z0, z1, y0, y1), r, .6, sens)
def face_avant(E, v, zf, k=1.0):
    """Pare-brise en une pièce, girouette, optiques, essuie-glaces, rétroviseurs."""
    v.baie(bloc('z', [(-1.13, 1.12), (1.13, 1.12), (1.09, 2.50), (-1.09, 2.50)], .13, zf-.75), 'pare_brise', bord=.05, prof=.006); v.rentre(bloc('z', rect(-1.0, 1.0, 2.58, 2.88), .05, zf-.8), .012, 'ecran', 'noir', feu='girouette', uv=lambda P: np.stack([(1.0-P[:, 0])/2.0*1.0, (P[:, 1]-2.58)/.30], 1))
    f = bloc('z', [(.62, .66), (.60, .86), (1.02, .96), (1.17, .94), (1.17, .72)], .04, zf-.6); g = lambda P: f(np.abs(P)*[1, 1, 0]+P*[0, 0, 1]); v.coupe('peau', g, 'ph'); F = v.zone('ph'); v.pose({'ph': 'optique_noire'}, prof={'ph': .045}); v.Z['ph'] = F; v.pose({'ph': 'verre_clair'}, prof={'ph': .001}, option='opt_avg', verre=('ph',))
    for x, fe in ((.76, 'croisement'), (.92, 'route')): E.tour([(0, 0), (0, .052), (.02, .052), (.026, .036), (.03, 0)], (x, .79, zf-.065), (x, .79, 99), 'led', 16, feu=fe, cotes='gd')
    E.tube([(.63, .875, zf-.02), (.98, .955, zf-.055), (1.12, .945, zf-.12)], .010, 'led', 6, 3, feu='jour', cotes='gd'); E.boite((1.09, .80, zf-.11), (.09, .08, .05), 'orange', .015, feu='clign_*', cotes='gd'); E.V.plaque((0, .53, zf+.004), 1); v.coupe('peau', lambda P: np.maximum(P[:, 1]-.46, zf-1.0-P[:, 2]), 'bas'); E.boite((0, .98, zf-.004), (.95, .012, .02), 'noir', .004)
    for s_ in (1, -1): E.tube([(s_*.95, 2.72, zf-.30), (s_*1.30, 2.70, zf-.02), (s_*1.36, 2.50, zf+.12), (s_*1.36, 2.32, zf+.14)], .020, 'plastique', 7, 4); E.pose(*boite(s_*1.36, 2.08, zf+.14, .20, .44, .09, .04, 3, 1), 'plastique', piece='retro_g' if s_ > 0 else 'retro_d'); E.pose(*boite(s_*1.36, 2.08, zf+.092, .165, .39, .008, .025, 2, 1), 'miroir', piece='retro_g' if s_ > 0 else 'retro_d'); E.V.articule('retro_'+('g' if s_ > 0 else 'd'), (s_*1.2, 2.6, zf-.1), (0, 1, 0), .5)
    for a, b in ((.95, .10), (-.05, -.90)): E.tube([(a, 1.09, zf-.0), (b, 1.17, zf-.012)], .011, 'noir', 5); E.tube([(b-.38, 1.15, zf-.006), (b+.42, 1.19, zf-.022)], .007, 'noir', 5)
def porte_bus(E, v, z, l=1.22, y0=.40, y1=2.52):
    """Porte à deux vantaux vitrés, côté droit."""
    for a, b in ((z-l/2, z-.008), (z+.008, z+l/2)): v.baie(cote(-1, a, b, y0, y1, .035), 'v2', mat='verre', cadre='laque', bord=.055, prof=.012); m = (a+b)/2; E.boite((-1.262, 1.25, b-.035 if a < z-.1 else a+.035), (.02, .95, .025), 'orange', .008)
    E.boite((-1.20, y0-.03, z), (.14, .03, l), 'orange', .006)
def interieur_bus(E, zf, zr, portes=(), cabine=True, essieux=()):
    """Plancher, sièges, barres, luminaires, poste de conduite."""
    L = zf-zr; m = (zf+zr)/2; E.boite((0, H0+.025, m), (2.36, .05, L-.3), 'plastique', .01); E.boite((0, 2.95, m), (2.2, .03, L-.5), 'plastique_clair', .01); [E.boite((s_*.72, 2.925, m), (.12, .02, L-.8), 'blanc', .006, feu='plafond') for s_ in (1, -1)]
    for e in essieux:  # caissons au-dessus des roues
        for s_ in (1, -1): E.boite((s_*.655, .73, e), (.04, .74, 1.24), 'plastique', .01); E.boite((s_*.95, 1.092, e), (.60, .03, 1.24), 'plastique', .01); [E.boite((s_*.95, .73, e+d), (.60, .74, .03), 'plastique', .01) for d in (.61, -.61)]
    z = zf-(2.9 if cabine else .75)
    while z > zr+.75:
        haut = .33 if any(abs(z-e) < .80 for e in essieux) else 0; pres = any(abs(z-p) < 1.0 for p in portes)
        for s_ in (1, -1):
            if s_ < 0 and pres: continue
            [E.siege(s_*x, H0+.38+haut, z, .92, 'tissu', 1, (.05, .07, .16)) for x in ((.92, .47) if s_ > 0 else (.92,))]
        z -= .80
    for x in (.36, -.36): E.tube([(x, 2.18, zf-1.9), (x, 2.18, zr+.4)], .016, 'orange', 6)
    for z in np.arange(zf-2.4, zr+.6, -1.6): [E.tube([(s_*.36, H0+.05, z), (s_*.36, 2.92, z)], .017, 'orange', 7) for s_ in (1, -1)]
    if not cabine: return None
    E.boite((.62, .62, zf-1.35), (1.12, .55, 1.9), 'plastique', .03); E.siege(.62, 1.10, zf-1.72, 1.05, 'tissu', 1, (.03, .03, .035)); mains = E.barre_volant((.62, 1.52, zf-1.10), 62, .22); E.tube([(.62, 1.48, zf-1.08), (.62, 1.0, zf-.85)], .04, 'plastique', 8); E.coque([(zf-.20, [(.7, .5), (1.2, .5)]), (zf-.95, [(.7, .5), (1.2, .5)])], [(zf-.2, 1.10), (zf-.6, 1.22), (zf-.95, 1.12)], .55, zf-.22, zf-.95, .05, .04).P.__iadd__(np.array([0, 0, 0])) if False else E.boite((.62, .98, zf-.62), (1.15, .36, .62), 'plastique', .06, n=3); E.cadre((.62, 1.185, zf-.80), (.24, 0, 0), (0, .05, .07), 'ecran', 'compteur'); E.boite((.05, 1.35, zf-2.08), (.05, 1.55, .9), 'verre_teinte' if False else 'plastique', .015)
    return dict(posture='assis', bassin=[.62, 1.20, round(zf-1.70, 3)], dossier=12, mains=mains, volant=[.62, 1.52, round(zf-1.10, 3)], incl_volant=62, pieds=[[.72, .92, round(zf-1.0, 3)], [.52, .92, round(zf-1.0, 3)]], yeux=[.62, 1.92, round(zf-1.62, 3)])
def flanc_vitre(E, v, sens, bornes_, option0=3, y0=1.06, y1=2.52):
    """Baies latérales entre les abscisses données."""
    for i, (a, b) in enumerate(bornes_): v.baie(cote(sens, b, a, y0, y1, .05), 'v%d' % (option0+i % 8), mat='verre_teinte', cadre='laque', bord=.018, prof=.006)
def arriere_bus(E, v, zr):
    v.baie(bloc('z', rect(-.95, .95, 1.62, 2.42), .10, -zr-.4, -1), 'lunette', mat='verre_teinte', bord=.04); v.rentre(bloc('z', rect(-.80, .80, .72, 1.32), .04, -zr-.4, -1), .02, 'plastique', 'noir', feu='calandre', uv=lambda P: P[:, :2])
    for s_, g in ((1, 'g'), (-1, 'd')):
        for y, m, f in ((1.02, 'rouge', 'arriere'), (1.22, 'orange', 'clign_'+g), (.84, 'blanc', 'recul'), (2.62, 'rouge', 'stop')): E.cyl((s_*1.03, y, zr+.05), (s_*1.03, y, zr-.022), .068, 'laque', 18); E.cyl((s_*1.03, y, zr-.018), (s_*1.03, y, zr-.034), .055, m, 18, feu=f)
    E.V.plaque((0, .56, zr-.002), -1); E.boite((0, 2.74, zr+.075), (.62, .16, .05), 'ecran', .01, feu='rien')
def toit_bus(E, z0, z1, k=2):
    for i in range(k): m = z0+(z1-z0)*(i+.5)/k; q = E.coque([(m+1.15, [(H1-.04, .92), (H1+.24, .86)]), (m-1.15, [(H1-.04, .92), (H1+.24, .86)])], H1+.24, H1-.05, m+1.15, m-1.15, .06, .05); q.pose({'peau': 'peinture'}); [E.boite((0, H1+.245, m+d), (1.3, .012, .5), 'plastique', .004) for d in (.5, -.5)]
def finit_bus(E, v, zf, zr, cond, essieux, deux=.80, **k):
    """Deuxième couleur en bas et à l'arrière, joints, fiche."""
    v.coupe('peau', lambda P: P[:, 1]-(deux+.0*P[:, 2]), 'jupe'); [E.tube([(s_*1.268, .70, a), (s_*1.268, .70, b)], .008, 'noir', 4) for s_ in (1, -1) for a, b in ((essieux[0]-.7, (essieux[1]+.7) if len(essieux) > 1 else zr+.3),)] if False else None; v.pose({'peau': 'peinture', 'bas': 'plastique'}); v.pose({'jupe': 'peinture'}, option='toit'); E.V.regl = dict(dict(cibles=(24000, 1500, 5600, 1100), cible_h=(56000, 3200), tourne=False), **k); cond and E.fiche(cond, None, places={'debout1': [-.2, 1.3, round((zf+zr)/2, 3)], 'arg': [.92, .92, round(zf-3.0, 3)]}); return E.V
def bus(h=None):
    """Autobus urbain à plancher bas, trois portes."""
    E = Engin('bus'); L = 11.95; zf, zr = L/2, -L/2; ax = (zf-2.72, zf-8.62); E.roues(ax, 1.08, .48, .285, 'camion', .6, (ax[1],)); E.cuves(ax, 1.08, .48, .285, x1=1.24); v = caisse_bus(E, zf, zr, True, True, ax); face_avant(E, v, zf); P = (zf-1.30, zf-5.55, zf-10.35)
    for z in P: porte_bus(E, v, z, 1.20 if z != P[1] else 1.32)
    v.baie(cote(1, zf-2.10, zf-.62, 1.10, 2.50, .08), 'avg', bord=.03); b = [(zf-2.24-1.52*i, zf-2.24-1.52*i-1.46) for i in range(6)]; flanc_vitre(E, v, 1, b); flanc_vitre(E, v, -1, [(zf-2.05, zf-3.40), (zf-3.46, zf-4.80), (zf-6.30, zf-7.78), (zf-7.84, zf-9.62)], 7); arriere_bus(E, v, zr); toit_bus(E, zf-2.5, zr+1.6, 3); c = interieur_bus(E, zf, zr, P, True, ax); return finit_bus(E, v, zf, zr, c, ax)
def soufflet(E, zf, l=.95):
    """Soufflet d'articulation : plis réguliers, posé devant la seconde caisse."""
    w, y0, y1 = 1.13, .46, 2.93; S = []; n = 13
    for i in range(n): k = 0 if i % 2 else .085; q = section_ronde(2*(w-k), (y1-y0)-2*k, .16, 4); S.append(np.stack([q[:, 0], q[:, 1]+(y0+y1)/2, np.full(len(q), zf+l*i/(n-1))], 1))
    P, F = loft(np.array(S), False); E.pose(P, F, 'plastique', angle=25); E.pose(P*[.985, .99, 1], F[:, ::-1], 'plastique_clair', angle=25); E.cyl((0, .36, zf+l*.5), (0, .44, zf+l*.5), .95, 'plastique', 30)
def trolleybus(h=None):
    """Trolleybus articulé, caisse avant : cabine, deux portes, articulation à l'arrière."""
    E = Engin('trolleybus'); L = 10.05; zf, zr = L/2, -L/2; ax = (zf-2.72, zf-8.65); E.roues(ax, 1.08, .48, .285, 'camion', .6, (ax[1],)); E.cuves(ax, 1.08, .48, .285, x1=1.24); v = caisse_bus(E, zf, zr, True, False, ax); face_avant(E, v, zf); P = (zf-1.30, zf-5.55)
    for z in P: porte_bus(E, v, z, 1.20 if z != P[1] else 1.32)
    v.baie(cote(1, zf-2.10, zf-.62, 1.10, 2.50, .08), 'avg', bord=.03); flanc_vitre(E, v, 1, [(zf-2.24-1.52*i, zf-2.24-1.52*i-1.46) for i in range(5)]); flanc_vitre(E, v, -1, [(zf-2.05, zf-3.40), (zf-3.46, zf-4.80), (zf-6.30, zf-7.78), (zf-7.84, zf-9.62)], 7); toit_bus(E, zf-2.5, zr+.9, 2); c = interieur_bus(E, zf, zr, P, True, ax); V = finit_bus(E, v, zf, zr, c, ax); V.meta['attelage'] = round(zr-.475, 3); return V
def trolleybus_ar(h=None):
    """Trolleybus articulé, caisse arrière : soufflet, essieu moteur, deux portes, perches."""
    E = Engin('trolleybus_ar'); L = 7.05; zf, zr = L/2, -L/2; ax = (zf-3.05,); E.roues((ax[0], ax[0]), 1.08, .48, .285, 'camion', .6, (ax[0],)); V = E.V; V.rp = V.rp[:2]; V.meta['roues'] = V.meta['roues'][:2]; V.meta['empattement'] = 3.5; E.cuves(ax, 1.08, .48, .285, x1=1.24); v = caisse_bus(E, zf, zr, False, True, ax); P = (zf-1.10, zf-5.25)
    for z in P: porte_bus(E, v, z, 1.26)
    flanc_vitre(E, v, 1, [(zf-.20-1.52*i, zf-.20-1.52*i-1.46) for i in range(4)]); flanc_vitre(E, v, -1, [(zf-1.95, zf-3.10), (zf-3.16, zf-4.45)], 7); arriere_bus(E, v, zr); toit_bus(E, zf-.4, zr+2.6, 1); interieur_bus(E, zf, zr, P, False, ax); soufflet(E, zf)
    for s_ in (1, -1): a, b = np.array([s_*.30, 3.42, zf-1.6]), np.array([s_*.34, 5.55, zr-1.9]); E.tube([a, a+(b-a)*.3, b], [.040, .034, .022], 'laque', 8); E.boite(a, (.20, .16, .55), 'laque', .03); E.boite(b, (.05, .10, .16), 'acier', .015); E.tube([a+[0, .05, -.1], a+[0, .30, -.75]], .012, 'acier', 5)
    E.boite((0, 3.36, zf-1.6), (1.2, .10, .9), 'plastique', .03); finit_bus(E, v, zf, zr, None, ax); V.meta['attelage_av'] = round(zf+.475, 3); V.meta['timon'] = round(zf+.475-ax[0], 3); E.fiche(dict(posture='assis', bassin=[.92, .92, 0], dossier=10, mains=[[1.0, 1.2, .3], [.8, 1.2, .3]], volant=[.9, 1.2, .4], incl_volant=60, pieds=[[1, .5, .4], [.8, .5, .4]], yeux=[.92, 1.6, 0])); return V
RECETTES = {'bus': bus, 'trolleybus': trolleybus, 'trolleybus_ar': trolleybus_ar}
if __name__ == '__main__':
    import sys, time
    n = sys.argv[1]; t = time.time(); V = RECETTES[n](); print('fait', round(time.time()-t, 1)); apercu(n, V, sys.argv[2] if len(sys.argv) > 2 else 'avant|arriere|profil|pres', teinte=eval(sys.argv[3]) if len(sys.argv) > 3 else (.80, .80, .78)); print(round(time.time()-t, 1), 's')
