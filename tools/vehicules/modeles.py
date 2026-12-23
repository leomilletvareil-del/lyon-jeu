"""Recettes des modèles. python3 modeles.py <nom> [--apercu dossier]"""
import sys, numpy as np
from vehicule import *
def compacte():
    from famille import fabrique
    H = dict(zp=.50, yt=.90, demi=.70, z_pb=.90, xc=.36, sol=.235, hanche=(.36, .46, -.16), volant=(.815, .24), incl_volant=24, z_ar=-1.15, ceinture=.90, z_toit=(-1.30, .12), l_toit=.50, ref_toit=1.0, banquette=(-.98, .47), plage=(-1.18, -1.5, .90), dos_ar=(-1.52, .9), retro=(0, 1.235, .30))
    V = fabrique('compacte', 'compacte', (.985, 1.02, .965), dict(R=.335, Rj=.235, W=.225, style='sport', etrier='etrier'), H, dict(jonc_ar='satin')); V.meta['capot'] = [1.16, .55]; return V
def berline():
    from famille import fabrique
    H = dict(zp=.56, yt=.91, demi=.70, z_pb=.98, xc=.36, sol=.23, hanche=(.36, .45, -.10), volant=(.815, .30), incl_volant=24, z_ar=-1.10, ceinture=.915, z_toit=(-1.0, .22), l_toit=.50, ref_toit=1.0, banquette=(-.98, .43), plage=(-1.18, -1.62, .945), dos_ar=(-1.62, .9), retro=(0, 1.19, .40), garni='cuir_beige', assise='cuir_beige')
    V = fabrique('berline', 'berline', (1.0275, 1.0275, 1.0275), dict(R=.345, Rj=.242, W=.235, style='turbine', etrier='acier'), H, dict(jonc_ar='chrome', entourage='laque')); V.meta['capot'] = [1.12, .65]; return V
def break_():
    from famille import fabrique
    H = dict(zp=.56, yt=.90, demi=.69, z_pb=.98, xc=.36, sol=.23, hanche=(.36, .46, -.10), volant=(.815, .30), incl_volant=24, z_ar=-1.55, ceinture=.905, z_toit=(-1.7, .22), l_toit=.50, ref_toit=1.0, banquette=(-.95, .46), plage=(-1.30, -1.95, .90), dos_ar=(-1.95, .9), retro=(0, 1.22, .40))
    V = fabrique('break', 'break', (1.0, 1.02, 1.03), dict(R=.338, Rj=.232, W=.222, style='classique', etrier='acier'), H, dict(jonc_ar='satin', feux_fumes=True)); V.meta['capot'] = [1.12, .65]
    # barres de toit
    R = Rayons(V.caisse.fond()['P'], V.caisse.fond()['F'])
    for s in (1, -1):
        z = np.linspace(-1.55, .02, 9); r = R.sc.run(np.stack([np.full(9, s*.50), np.full(9, 2.2), z], 1).astype('f4'), np.tile([0., -1, 0], (9, 1)).astype('f4'), query='DISTANCE'); y = 2.2-r; p = np.stack([np.full(9, s*.50), y+.045, z], 1); p[0, 1] -= .04; p[-1, 1] -= .04; P, F = tube(lisse_courbe(p, 3), .013, 8); V.caisse.ajoute(P, F, 'satin')
        for k in (2, 6): P, F = boite(s*.50, y[k]+.022, z[k], .022, .05, .07, .008, 1, 1); V.caisse.ajoute(P, F, 'plastique')
    return V
def suv():
    from famille import fabrique
    H = dict(zp=.52, yt=1.06, demi=.73, z_pb=.92, xc=.37, sol=.36, hanche=(.37, .64, -.15), volant=(.98, .27), incl_volant=26, z_ar=-1.2, ceinture=1.055, z_toit=(-1.35, .12), l_toit=.52, ref_toit=1.2, banquette=(-1.0, .64), plage=(-1.22, -1.58, 1.05), dos_ar=(-1.6, 1.05), retro=(0, 1.42, .30))
    V = fabrique('suv', 'suv', (1.035, 1.13, 1.0), dict(R=.365, Rj=.245, W=.235, style='etoile', etrier='acier', voie=.80), H, dict(protections=.33, releve=.045, jonc_ar='satin', retro=1.08, toit_noir=False)); V.meta['capot'] = [1.36, .55]
    # élargisseurs d'ailes en plastique
    R = Rayons(V.caisse.fond()['P'], V.caisse.fond()['F'])
    for x, y, z in V.rp:
        s = 1 if x > 0 else -1; A = np.linspace(-.18, np.pi+.18, 34); yc = .345*1.13+.045; r0 = .375; S = []
        for a in A:
            py, pz = yc + r0*np.sin(a), z + r0*np.cos(a); d = R.sc.run(np.array([[s*1.5, py+.035*np.sin(a), pz+.035*np.cos(a)]], 'f4'), np.array([[-s, 0, 0]], 'f4'), query='DISTANCE')[0]; e = 1.5-d if d < .9 else np.nan; S.append((py, pz, e, a))
        E = np.array([q[2] for q in S]); k = np.isfinite(E); E = np.interp(np.arange(len(E)), np.flatnonzero(k), E[k]); E = np.convolve(np.pad(E, 3, 'edge'), np.ones(7)/7, 'valid'); q = []
        for (py, pz, _, a), e in zip(S, E): n = np.array([0, np.sin(a), np.cos(a)]); c = np.array([s*e, py, pz]); X = np.array([s, 0, 0]); q.append([c - n*.035 - X*.05, c - n*.035 + X*.012, c - n*.022 + X*.020, c + n*.030 + X*.016, c + n*.042 + X*.004, c + n*.040 - X*.03])
        P, F = loft(q); V.caisse.ajoute(P, F, 'plastique', angle=40)
    return V
LISTE = dict(compacte=compacte, berline=berline, suv=suv); LISTE['break'] = break_
import generique
from bus import bus as _bus
LISTE['bus'] = _bus
for _n in ('citadine', 'ancienne', 'utilitaire', 'sportive', 'scooter', 'velo'):
    if hasattr(generique, _n): LISTE[_n] = getattr(generique, _n)
def apercu(V, sortie):
    import apercu as A; d, v = ensemble(V); c, g = couleurs(d); D = Lot(); D.verse(d); t = v if len(v['F']) else None; L = V.meta.get('longueur', 4.4); P, N, F = d['P'], d['N'], d['F']; h = P[:, 1].max(); A.planche(P, N, F, c, A.vues(L, h*.48, .85)[:4] + [A.vues(L, h*.48, .85)[4], ((.36, V.meta['conducteur']['yeux'][1], V.meta['conducteur']['yeux'][2]), (.18, V.meta['conducteur']['volant'][1]+.12, V.meta['conducteur']['volant'][2]+.6), 66)] if V.meta.get('conducteur') else A.vues(L, h*.48, .85), sortie, rug=g, cols=3, W=640, H=420)
if __name__ == '__main__':
    n = sys.argv[1]
    if n == 'accessoires': import accessoires; sys.exit()
    V = LISTE[n](); 
    if '--apercu' in sys.argv: V.meta.setdefault('longueur', 4.4); apercu(V, sys.argv[sys.argv.index('--apercu')+1] + f'/{n}.jpg')
    V.ecrit(**getattr(V, 'reglages', {}))
