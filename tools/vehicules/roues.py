"""Générateur de roues. Axe x, face extérieure vers +x, centre à l'origine. detail : 3 joueur, 2 proche, 1 moyen, 0 lointain."""
import numpy as np
from maillage import *
from pieces import Lot, MAT
def pneu(L, R, Rj, W, n, detail):
    h = R - Rj
    if detail >= 2:
        g = lambda x: [(x-.0045, R-.0005), (x-.004, R-.0075), (x+.004, R-.0075), (x+.0045, R-.0005)]
        p = [(-.40*W, Rj-.004), (-.455*W, Rj+.06*h), (-.50*W, Rj+.34*h), (-.505*W, Rj+.52*h), (-.49*W, Rj+.76*h), (-.455*W, R-.014), (-.40*W, R-.003)]
        for x in (-.24*W, -.08*W, .08*W, .24*W) if detail == 3 else (): p += g(x)
        p += [(.40*W, R-.003), (.455*W, R-.014), (.488*W, Rj+.78*h), (.492*W, Rj+.74*h), (.505*W, Rj+.52*h), (.50*W, Rj+.34*h)] + ([(.496*W, Rj+.30*h), (.488*W, Rj+.29*h)] if detail == 3 else []) + [(.455*W, Rj+.06*h), (.40*W, Rj-.004)]
    elif detail == 1: p = [(-.42*W, Rj), (-.5*W, Rj+.5*h), (-.42*W, R), (.42*W, R), (.5*W, Rj+.5*h), (.42*W, Rj)]
    else: p = [(-.45*W, Rj), (-.45*W, R), (.45*W, R), (.45*W, Rj*.98)]
    P, F = revolution(p, n); L.ajoute(P, F, 'pneu', tourne=1, angle=50)
def rayon(phi, r0, r1, w0, w1, x0, x1, ep0, ep1, creux, dphi=0.0, k=9, n=3, arr=.35, torsion=0.0):
    S = []
    for i in range(k):
        t = i/(k-1); r = r0 + (r1-r0)*t; w = w0 + (w1-w0)*t; e = ep0 + (ep1-ep0)*t; xf = x0 + (x1-x0)*t - creux*4*t*(1-t); a = phi + dphi*t**1.3 + torsion*t*t
        s = section_ronde(w, e, min(w, e)*arr, n); er = np.array([0, np.cos(a), np.sin(a)]); et = np.array([0, -np.sin(a), np.cos(a)]); ex = np.array([1., 0, 0]); S.append(er*r + ex*(xf - e/2) + s[:, :1]*et + s[:, 1:]*ex)
    P, F = loft(S)
    return P, F
STYLES = dict(camion=dict(rayons=0, camion=True, double=0, w=(.02, .02), ep=(.02, .02), creux=0, teinte='satin', Rj=.192), 
    sport=dict(rayons=5, double=.17, w=(.030, .021), ep=(.034, .026), creux=.012, teinte='bicolore'),
    multi=dict(rayons=10, double=0, w=(.026, .017), ep=(.034, .024), creux=.016, teinte='alu_noir'),
    turbine=dict(rayons=7, double=0, w=(.040, .052), ep=(.030, .022), creux=.006, torsion=.28, teinte='bicolore'),
    etoile=dict(rayons=5, double=0, w=(.060, .050), ep=(.034, .026), creux=.010, teinte='alu'),
    classique=dict(rayons=5, double=.13, w=(.026, .020), ep=(.030, .022), creux=.006, teinte='alu'),
    enjoliveur=dict(rayons=9, double=0, w=(.030, .040), ep=(.016, .012), creux=-.006, teinte='gris'),
    tole=dict(rayons=0, teinte='acier'),
    batons=dict(rayons=20, double=0, w=(.013, .010), ep=(.026, .018), creux=.010, teinte='alu'),
    gt=dict(rayons=5, double=.24, w=(.024, .016), ep=(.036, .026), creux=.020, teinte='alu_noir'),
    lames=dict(rayons=8, double=0, w=(.052, .046), ep=(.022, .016), creux=.004, torsion=.18, teinte='alu'),
    retro=dict(rayons=0, teinte='satin', Rj=.182), utilitaire=dict(rayons=0, teinte='acier', Rj=.205),
    aero=dict(rayons=6, double=0, w=(.085, .110), ep=(.014, .012), creux=.002, teinte='bicolore'))
def roue(style='sport', R=.33, Rj=.225, W=.215, detail=3, disque=True, trous=5):
    """Roue complète tournante (pneu, jante). Le disque tourne aussi ; l'étrier est à part (voir etrier)."""
    L = Lot(); s = STYLES[style]; n = {3: 48, 2: 26, 1: 14, 0: 8}[detail]; pneu(L, R, Rj, W, n, detail); xf = .40*W; te = s['teinte']; metal = {'bicolore': 'alu', 'gris': 'satin'}.get(te, te); fond = 'alu_noir' if te == 'bicolore' else metal
    if detail == 0: P, F = revolution([(xf*.9, Rj), (xf*.55, .002)], n); L.ajoute(P, F, metal, tourne=1, couleur=np.array(MAT[metal][0])*.45); return L
    # voile et rebord de jante
    if detail >= 2: p = [(-.42*W, Rj-.002), (-.42*W, Rj-.016), (.30*W, Rj-.022), (xf-.006, Rj-.014), (xf+.004, Rj-.010), (xf+.007, Rj-.003), (xf+.004, Rj+.004), (.41*W, Rj+.004)][::-1]
    else: p = [(-.42*W, Rj-.01), (.30*W, Rj-.022), (xf+.004, Rj-.006), (.41*W, Rj+.004)][::-1]
    P, F = revolution(p, n); L.ajoute(P, F, 'alu' if te == 'bicolore' else metal, tourne=1, angle=35)
    if s.get('camion'):  # jante de poids lourd : voile profond, dix écrous, moyeu saillant
        q = [(xf-.010, .0005), (xf-.010, .040), (xf-.016, .052), (xf-.075, .056), (xf-.078, .092), (xf-.070, .100), (xf-.040, Rj*.72), (xf-.034, Rj*.80), (xf-.060, Rj-.018)]; q = q if detail >= 2 else q[::2]+q[-1:]; P, F = revolution(q[::-1], n); L.ajoute(P, F, metal, tourne=1, angle=40)
        if detail >= 2:
            for i in range(8): a = 2*np.pi*i/8; P, F = revolution([(xf-.0385, .016), (xf-.0365, .013), (xf-.0365, .0008)], 10); L.ajoute(P+np.array([0, np.cos(a), np.sin(a)])*Rj*.66, F, 'noir', tourne=1, angle=20)
            for i in range(10): a = 2*np.pi*(i+.5)/10; P, F = revolution([(xf-.080, .0065), (xf-.064, .0062), (xf-.062, .004), (xf-.062, .0004)], 6); L.ajoute(P+np.array([0, np.cos(a), np.sin(a)])*.079, F, 'satin', tourne=1, angle=20)
        return L
    if s['rayons'] == 0:
        q = [(xf-.045, .0), (xf-.045, .03), (xf-.052, .045), (xf-.060, .075), (xf-.030, .105), (xf-.024, Rj*.70), (xf-.040, Rj-.02)]; q = q if detail >= 2 else q[::2]
        P, F = revolution(q[::-1], n); L.ajoute(P, F, 'acier', tourne=1, angle=60)
        if detail >= 2:
            for i in range(10):
                a = 2*np.pi*i/10; P, F = revolution([(xf-.0245, .017), (xf-.0225, .013), (xf-.0225, .001)], 10); c = np.array([0, np.cos(a), np.sin(a)])*Rj*.62; L.ajoute(P*np.array([1, 1.0, 1.0]) + c + [-.0005, 0, 0], F, 'noir', tourne=1, angle=20)
            for i in range(5): a = 2*np.pi*(i+.5)/5; P, F = revolution([(xf-.062, .011), (xf-.040, .010), (xf-.038, .007), (xf-.038, .0005)], 6); L.ajoute(P + np.array([0, np.cos(a), np.sin(a)])*.058, F, 'satin', tourne=1, angle=20)
            P, F = revolution([(xf-.05, .032), (xf-.028, .030), (xf-.022, .022), (xf-.022, .0005)], 16); L.ajoute(P, F, 'plastique', tourne=1, angle=30)
        return L
    if detail == 1:
        P, F = revolution([(xf-.03, Rj-.012), (xf-.045, .002)], n); L.ajoute(P, F, 'noir' if te != 'gris' else 'plastique', tourne=1); m = s['rayons']
        for i in range(m):
            for sg in ((-1, 1) if s['double'] else (0,)):
                a = 2*np.pi*i/m; b = a + sg*s['double'] + s.get('torsion', 0); wa, wb = s['w'][0]*.55, s['w'][1]*.62; e = lambda t: np.array([0, np.cos(t), np.sin(t)]); f = lambda t: np.array([0, -np.sin(t), np.cos(t)]); r1 = Rj-.012
                Q = np.array([e(a)*.03 - f(a)*wa + [xf-.012, 0, 0], e(a)*.03 + f(a)*wa + [xf-.012, 0, 0], e(b)*r1 + f(b)*wb + [xf-.004, 0, 0], e(b)*r1 - f(b)*wb + [xf-.004, 0, 0]]); L.ajoute(Q, [(0, 1, 2), (0, 2, 3)], metal, tourne=1, angle=10)
        return L
    m = s['rayons']; k = 8 if detail == 3 else 4; sn = 2 if detail == 3 else 1; r0 = .040; r1 = Rj-.012
    for i in range(m):
        for sg in ((-1, 1) if s['double'] else (0,)):
            P, F = rayon(2*np.pi*i/m + sg*s['double']*.18, r0, r1, s['w'][0], s['w'][1], xf-.014, xf-.004, s['ep'][0], s['ep'][1], s['creux'], sg*s['double']*.82, k, sn, .28, s.get('torsion', 0))
            if te == 'bicolore': fn = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]; L.ajoute(P, F, np.where(fn[:, 0] > .75, 'alu', 'alu_noir'), tourne=1, angle=32)
            else: L.ajoute(P, F, metal, tourne=1, angle=38)
    # moyeu, cache central, écrous
    c = xf-.012; P, F = revolution([(c-.045, .060), (c-.004, .060), (c+.001, .054), (c-.002, .034), (c+.002, .030), (c+.005, .024), (c+.006, .0005)][::-1][::-1], 40 if detail == 3 else 14); L.ajoute(P, F, fond, tourne=1, angle=28)
    if detail == 3:
        for i in range(trous):
            a = 2*np.pi*(i+.5)/trous; o = np.array([0, np.cos(a), np.sin(a)])*.0455; P, F = revolution([(c+.0012, .0078), (c+.0016, .0004)], 14); L.ajoute(P + o, F, 'noir', tourne=1); P, F = revolution([(c-.006, .0058), (c+.0045, .0056), (c+.006, .004), (c+.006, .0004)], 6); L.ajoute(P + o, F, 'satin', tourne=1, angle=20)
        P, F = revolution([(.10*W, Rj-.030), (.10*W+.006, Rj-.034)], 8); t = tourne(P, 'x', 25)  # valve
    P, F = revolution([(-.40*W, .06), (-.40*W, Rj-.017)], n); L.ajoute(P, F, 'noir', tourne=1)
    if disque:
        rd = Rj*.80; x = .02*W; P, F = revolution([(x-.024, .07), (x-.024, rd), (x-.015, rd), (x-.015, rd-.004), (x-.009, rd-.004), (x-.009, rd), (x, rd), (x, .085), (x+.012, .082), (x+.012, .001)], n); L.ajoute(P, F, 'disque', tourne=1, angle=25)
        if detail == 3:
            for i in range(24):
                a = 2*np.pi*i/24; r = rd*(.70 + .22*((i % 3)/2)); P, F = revolution([(x+.0006, .0035), (x+.0008, .0003)], 6); L.ajoute(P + np.array([0, np.cos(a), np.sin(a)])*r, F, 'noir', tourne=1)
    return L
def cabochon(L, xf, Rj, n):
    """Enjoliveur central chromé des années 80, posé sur une jante en tôle."""
    P, F = revolution([(xf-.030, Rj*.52), (xf-.014, Rj*.50), (xf-.004, Rj*.42), (xf+.004, Rj*.22), (xf+.006, .001)], n); L.ajoute(P, F, 'chrome', tourne=1, angle=40)
def etrier(R=.33, Rj=.225, W=.215, detail=3, arriere=False, mat='etrier'):
    """Étrier de frein, ne tourne pas ; placé côté arrière de la roue avant."""
    L = Lot(); rd = Rj*.80; x = .02*W; S = []; n = 9 if detail == 3 else 4; am = .42 if not arriere else .32
    for i in range(n):
        t = i/(n-1); a = np.pi + (t-.5)*2*am; f = 1 - .25*abs(2*t-1)**3; s = section_ronde(.052*f, .070*f, .012, 3 if detail == 3 else 1); er = np.array([0, np.cos(a), np.sin(a)]); S.append(er*(rd-.022) + s[:, :1]*er + s[:, 1:]*np.array([1., 0, 0]) + [x-.008, 0, 0])
    P, F = loft(S); P = tourne(P, 'x', 90 if not arriere else -90); L.ajoute(P, F, mat, tourne=0, angle=35); return L
def bibliotheque():
    """Toutes les jantes en deux niveaux, rayon 0,33 et largeur 0,22 (le jeu met à l'échelle) -> atelier/roues.glb"""
    from pieces import objet; from vehicule import TMP, _ao_roue; from glb import ecrire
    O = []; info = {}
    for st, d in STYLES.items():
        Rj = d.get('Rj', .228)
        for de in (3, 2):
            L = Lot(); w = roue(st, .33, Rj, .22, de); 
            if st == 'retro': cabochon(w, .40*.22, Rj, 28 if de == 3 else 12)
            L.verse(w); L.verse(etrier(.33, Rj, .22, de, mat='acier' if d['teinte'] in ('acier', 'satin') else 'etrier' if st in ('sport', 'gt', 'multi') else 'acier')); f = L.fond(); f['C'][:, 1] = 1
            # ce que l'atelier du garage repeint : la jante elle-même (sur une jante à deux tons, ses faces claires), jamais le disque ni l'étrier
            te = d['teinte']; m = np.zeros(len(f['P']), bool)
            for g in {'bicolore': ['alu'], 'gris': ['satin']}.get(te, [te]): m |= (np.abs(f['B'][:, :3] - np.array(MAT[g][1:4], float)) < .004).all(1)
            f['C'][m & (f['C'][:, 2] > .5), 3] = 33; O.append(objet(f'{st}_{de}', _ao_roue(f))); info[st] = dict(Rj=Rj)
    ecrire(TMP + 'roues.glb', O, extras=info); print({o['nom']: len(o['F']) for o in O})
if __name__ == '__main__': bibliotheque()
