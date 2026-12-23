"""Conversion de modèles libres peu détaillés : silhouettes arrondies (triangles PN), matières refaites, feux classés par couleur, roues, plaques et habitacle neufs."""
import numpy as np
from glb import lire
from maillage import *
from pieces import *
from vehicule import *
from habitacle import quad
CAND = '/home/claude/raw/eq_vehicules/cand/'
class Source:
    def __init__(s, nom, axe='z', sens=1, ech=(1, 1, 1), dec=(0, 0, 0), etire=None):
        s.L, s.im, _ = lire(CAND + nom + '.glb'); s.axe, s.sens, s.ech, s.etire, s.dec = axe, sens, np.array(ech, float), etire, np.array(dec, float); s.img = {}
    def T(s, P):
        Q = P if s.axe == 'z' else np.stack([-P[:, 2], P[:, 1], P[:, 0]], 1)
        if s.sens < 0: Q = Q*np.array([-1, 1, -1])
        Q = Q*s.ech + s.dec; return s.etire(Q) if s.etire else Q
    def texture(s, ti, uv):
        """Couleur linéaire lue dans une image de la source."""
        if ti is None or uv is None: return None
        k = ti['index']
        if k not in s.img: s.img[k] = np.asarray(s.im(ti).convert('RGB')).astype(float)/255
        I = s.img[k]; h, w = I.shape[:2]; u = (uv % 1.0)*[w, h] - .5; x0 = np.floor(u).astype(int); f = u - x0; g = lambda a, b: I[(x0[:, 1]+b) % h, (x0[:, 0]+a) % w]; c = (g(0, 0)*(1-f[:, :1]) + g(1, 0)*f[:, :1])*(1-f[:, 1:]) + (g(0, 1)*(1-f[:, :1]) + g(1, 1)*f[:, :1])*f[:, 1:]; return c**2.2
    def pieces(s, n=2, detail=None):
        """Parcourt les morceaux : (nom, matériau, P, N, F, uv, couleur texture) dans le repère du jeu, lissés."""
        for m in s.L:
            k = (detail(m) if detail else None) or n
            P0 = s.T(m.P); P1, N1, F1, src = normales(P0, m.F, angle=46); uv = None if m.UV is None else m.UV[src]; P, N, F, U = P1, N1, F1, uv
            if k > 1: P, N, F, U, _ = pn(P1, N1, F1, k, UV=uv)
            yield m.nom, m.mat, P, N, F, U, s.texture(m.mat['t_couleur'], U)
def classe_feu(c, z):
    """rouge / orange / blanc / sombre d'après une couleur linéaire (n,3)."""
    r, g, b = c.T; o = np.full(len(c), 'blanc', dtype='<U8'); o[(r > 2.4*g) & (r > .03)] = 'rouge'; o[(r > 1.6*b) & (g > .22*r) & (g < .75*r) & (r > .12)] = 'orange'; o[r+g+b < .06] = 'sombre'; return o
def citadine():
    """Petite trois-portes d'après « '07 Generic Coupe » (Daniel Zhabotinsky, CC-BY 4.0), raccourcie et rehaussée."""
    pas = lambda t: (lambda u: u*u*(3-2*u))(np.clip(t, 0, 1)); k = 4.26/168.35
    def etire(Q):
        P = Q.copy(); z = Q[:, 2]; P[:, 2] = z - .10*pas((z-.2)/.8) - .06*pas((z-1.45)/.6)*0 + .12*pas((-.25-z)/.7); P[:, 1] = Q[:, 1]*(1.0 + .11*pas((Q[:, 1]-.45)/.6)); return P
    S = Source('22abe528', ech=(k*.94, k*1.075, k*.985), etire=etire); R0 = [m for m in S.L if 'wheel_' in m.nom]; cz = sorted({round(float(S.T(m.P).mean(0)[2]), 3) for m in R0}); xw = np.mean([abs(S.T(m.P).mean(0)[0]) for m in R0]); yb = min(S.T(m.P)[:, 1].min() for m in R0); print('roues', cz, xw, yb)
    tole = np.vstack([S.T(m.P) for m in S.L if '/body' in m.nom or 'bumper' in m.nom]); dz = -(tole[:, 2].max()+tole[:, 2].min())/2; dec = np.array([0, -yb, dz])
    V = Vehicule('citadine'); av, ar = cz[-1]+dz, cz[0]+dz; V.roues_en(.715, av, ar, .312, .205, .195, 'enjoliveur', etrier='acier'); peau = []
    for nom, m, P, N, F, U, C in S.pieces(3, lambda m: 4 if 'glass_light' in m.nom else 3 if any(k in m.nom for k in ('body', 'doors', 'bumper', 'glass')) else 2):
        P = P + dec; c = P[F].mean(1); t = m['nom']; g = np.where(c[:, 0] > 0, 'g', 'd')
        if 'wheel_' in nom or 'interior' in nom or 'numberplate' in nom: continue
        porte = 'doors' in nom; L_ = lambda k: V.porte('av'+k).o if porte else V.caisse
        if t in ('body', 'bottom', 'plastic') and not porte: peau.append((P, F))
        if t == 'glass':
            for k in 'gd': q = porte & (g == k); V.porte('av'+k).v.ajoute(P, F[q], 'verre', N=N) if porte else None
            if not porte: a = (c[:, 2] < .1); V.vitres.ajoute(P, F[a], 'verre_teinte', N=N); V.vitres.ajoute(P, F[~a], 'verre', N=N)
        elif t == 'headlight_glass':
            cl = classe_feu(C[F].mean(1), c[:, 2]); av_ = c[:, 2] > 0; V.vitres.ajoute(P, F[av_ & (cl != 'orange')], 'verre_clair', N=N)
            for k in 'gd': V.caisse.ajoute(P, F[(cl == 'orange') & (g == k)], 'orange', 'clign_'+k, N=N)
            r = ~av_ & (cl != 'blanc') & (cl != 'orange'); V.vitres.ajoute(P, F[r], 'verre_rouge', 'arriere', N=N); V.caisse.ajoute(P, F[~av_ & (cl == 'blanc')], 'blanc', 'recul', N=N)
        else:
            mat = {'body': 'peinture', 'chrome': 'satin', 'plastic': 'plastique', 'bottom': 'dessous', 'grill': 'plastique', 'Chrome_lights': 'optique', 'void': 'noir'}[t]
            for k in 'gd': q = (g == k); L_(k).ajoute(P, F[q], mat, N=N)
    # projecteurs : lentille et couronne de jour dans l'optique avant ; ampoules arrière
    G = np.vstack([(S.T(m.P)+dec)[np.unique(m.F)] for m in S.L if 'headlight_glass' in m.nom]); G = G[G[:, 1] > .46]
    for s in (1, -1):
        q = G[(G[:, 2] > 0) & (G[:, 0]*s > 0)]; o = (q.min(0)+q.max(0))/2; print('optique', s, q.min(0).round(3), q.max(0).round(3)); o = o + [-s*.02, .0, -.02]
        for dx, r, f in ((.075, .038, 'croisement'), (-.055, .034, 'route')):
            P, F = revolution([(-.03, r*1.25), (.012, r*1.22), (.014, r*1.02)], 24); P = np.stack([P[:, 1], P[:, 2], P[:, 0]], 1); V.caisse.ajoute(P + o + [s*dx, 0, -abs(dx)*.35], F, 'optique_noire', inverse=False); P, F = revolution([(.002, r), (.012, r*.8), (.018, r*.45), (.020, .0005)], 24); P = np.stack([P[:, 1], P[:, 2], P[:, 0]], 1); V.caisse.ajoute(P + o + [s*dx, 0, -abs(dx)*.35], F, 'led', f)
        a = o + [-s*.10, -.052, .045]; b = o + [s*.10, -.048, -.035]; P, F = tube([a, (a+b)/2+[0, -.004, .012], b], .006, 8); V.caisse.ajoute(P, F, 'led', 'jour')
        q = G[(G[:, 2] < 0) & (G[:, 0]*s > .3)]; o = (q.min(0)+q.max(0))/2; P, F = boite(o[0]-s*.02, o[1]+.03, o[2]+.045, .15, .07, .03, .012, 2, 1); V.caisse.ajoute(P, F, 'rouge', 'arriere')
    P0 = np.vstack([p for p, _ in peau]); of = np.cumsum([0]+[len(p) for p, _ in peau]); F0 = np.vstack([f+of[i] for i, (_, f) in enumerate(peau)]); Rq = Rayons(P0, F0); V.peau = (P0, F0); z1, z0 = P0[:, 2].max(), P0[:, 2].min()
    V.plaque((0, .37, z1-.05), 1, cale=Rq); V.plaque((0, .735, z0+.05), -1, cale=Rq)
    V.soubassement((0, .19, z1-.25), (0, .21, z0+.25), .56)
    H = dict(zp=.50, yt=.97, demi=.66, z_pb=.85, xc=.34, sol=.25, hanche=(.34, .53, -.15), volant=(.88, .24), incl_volant=25, z_ar=-1.15, ceinture=.975, z_toit=(-1.35, .1), l_toit=.46, ref_toit=1.12, banquette=(-.95, .54), plage=(-1.18, -1.5, .98), dos_ar=(-1.5, .95), retro=(0, 1.30, .28), sport=False, chic=False)
    for k, s in (('avg', 1), ('avd', -1)): V.portes[k].pivot = [round(s*.78, 3), .55, .72]
    V.portes_z = (-.30, .70); V.termine(H, V.peau); V.meta['toit'] = [0, 1.455, -.2]; V.meta['capot'] = [1.25, .5]; return V

def _feux_couleur(V, P, N, F, C, g, vitre_av='verre_clair', av=True):
    cl = classe_feu(C[F].mean(1), None)
    for k in 'gd': V.caisse.ajoute(P, F[(cl == 'orange') & (g == k)], 'orange', 'clign_'+k, N=N)
    V.caisse.ajoute(P, F[cl == 'rouge'], 'rouge', 'arriere', N=N); V.caisse.ajoute(P, F[cl == 'blanc'], 'blanc' if not av else 'optique', 'recul' if not av else 'rien', N=N); V.caisse.ajoute(P, F[cl == 'sombre'], 'plastique', N=N)
def ancienne():
    """Petite voiture des années 1990 d'après « City Compact '95 » (Daniel Zhabotinsky, CC-BY 4.0) ; inscriptions et plaques retirées."""
    S = Source('122a22d2', axe='x', sens=-1, ech=(.98, 1.0, .985)); dec = np.array([0, 1.435, 0.])
    V = Vehicule('ancienne'); z = lambda i: float(S.T(S.L[i].P)[:, 2].mean()); V.roues_en(.675, z(19), z(10), .282, .175, .172, 'tole', trous=4, etrier='acier'); peau = []; T_ = lambda i: S.T(S.L[i].P)+dec
    for i, (nom, m, P, N, F, U, C) in enumerate(S.pieces(3, lambda m: 5 if any(k in m.nom for k in ('light', 'Trunkdoor_inner', 'Bumper_front_inner', 'Bumper_rear_inner')) else 3 if any(k in m.nom for k in ('body', 'GLASS')) else 1)):
        P = P + dec; c = P[F].mean(1); g = np.where(c[:, 0] > 0, 'g', 'd'); porte = any(k in nom for k in ('Door_FL', 'Door_FR', 'Door_Glass', 'Door_inner')); t = m['nom']
        if any(k in nom for k in ('Wheel_', 'interior_GEN', 'Dashboard', 'Seats', 'Steering', 'badge', 'Numberplate', 'Engine', 'Doorcard', 'doorcard', 'Hood_inner')): continue
        cote = 'g' if c[:, 0].mean() > 0 else 'd'
        if t == 'body': peau.append((P, F)); (V.porte('av'+cote).o if porte else V.caisse).ajoute(P, F, 'peinture', N=N)
        elif t == 'UCB_GLASS_CLEAN': (V.porte('av'+cote).v if porte else V.vitres).ajoute(P, F, 'verre' if (porte or 'Windshield' in nom) else 'verre_teinte', N=N)
        elif 'krmlgt' in t:
            f = 'arriere' if 'Brake' in nom else 'recul' if 'Reverse' in nom else None
            if 'glass_TS' in nom:
                for k in 'gd': V.vitres.ajoute(P, F[g == k], 'verre_clair', 'clign_'+k, N=N, couleur=np.array([.5, .14, .01]))
            elif f == 'arriere': V.vitres.ajoute(P, F, 'verre_rouge', f, N=N)
            elif f: V.vitres.ajoute(P, F, 'verre_clair', f, N=N)
            else: V.vitres.ajoute(P, F, 'verre_clair', N=N)
        elif 'lights' in nom: V.caisse.ajoute(P, F, 'optique', N=N)
        else:
            col = np.clip(C, 0, 1); lum = col.mean(1); L_ = V.porte('av'+cote).o if porte else V.caisse; L_.ajoute(P, F, 'plastique', N=N, couleur=np.clip(col*.8+.004, 0, .3)); 
            if 'inner' in nom: peau.append((P, F))
    G = T_(5)
    for s in (1, -1):
        q = G[G[:, 0]*s > .25]; o = (q.min(0)+q.max(0))/2; P, F = revolution([(-.05, .046), (-.005, .045), (-.02, .034), (-.05, .010), (-.05, .0005)], 24); P = np.stack([P[:, 1]*1.35, P[:, 2]*.92, P[:, 0]], 1); V.caisse.ajoute(P + o + [0, 0, -.012], F, 'optique'); P, F = revolution([(-.05, .016), (-.03, .014), (-.026, .0005)], 14); P = np.stack([P[:, 1], P[:, 2], P[:, 0]], 1); V.caisse.ajoute(P + o + [0, 0, -.01], F, 'led', 'croisement')
    P0 = np.vstack([p for p, _ in peau]); of = np.cumsum([0]+[len(p) for p, _ in peau]); F0 = np.vstack([f+of[i] for i, (_, f) in enumerate(peau)]); V.peau = (P0, F0); R = Rayons(P0, F0); a = T_(9); b = T_(7); V.plaque((0, a[:, 1].mean(), a[:, 2].mean()), 1, cale=R); V.plaque((0, b[:, 1].mean(), b[:, 2].mean()), -1, l=.46, h=.10, cale=R)
    V.soubassement((0, .20, 1.45), (0, .22, -1.45), .50)
    H = dict(zp=.42, yt=.93, demi=.64, z_pb=.82, xc=.33, sol=.27, hanche=(.33, .52, -.22), volant=(.84, .16), incl_volant=27, z_ar=-1.15, ceinture=.90, z_toit=(-1.3, .1), l_toit=.46, ref_toit=1.1, banquette=(-.92, .52), plage=(-1.15, -1.45, .90), dos_ar=(-1.45, .88), retro=(0, 1.26, .26), sport=False, chic=False)
    for k, s in (('avg', 1), ('avd', -1)): V.portes[k].pivot = [round(s*.76, 3), .55, .68]
    V.termine(H, V.peau); V.meta['toit'] = [0, 1.435, -.2]; V.meta['capot'] = [1.2, .5]; V.reglages = dict(hero=False); return V
def utilitaire():
    """Fourgon d'après « 2014 … » (razor24, CC-BY 4.0) : écussons et calandre d'origine retirés, face avant refaite sans marque."""
    k = .0105; S = Source('8a651ad1', ech=(k, k, k)); dec = np.array([0, .002, .02]); V = Vehicule('utilitaire'); T_ = lambda i: S.T(S.L[i].P)+dec; V.roues_en(.945, float(T_(26)[:, 2].mean()), float(T_(32)[:, 2].mean()), .362, .222, .225, 'tole', etrier='acier'); peau = []
    for i, (nom, m, P, N, F, U, C) in enumerate(S.pieces(2, lambda m: 2)):
        if i in range(15, 47): continue
        P = P + dec; c = P[F].mean(1); g = np.where(c[:, 0] > 0, 'g', 'd'); q = np.ones(len(F), bool); mt = m['nom']; feu = 'rien'
        # écussons : pièces isolées au centre, à l'avant et à l'arrière
        kk, l = composantes(P, F, 2e-4)
        for j in range(kk):
            r = l == j; x = P[F[r]].reshape(-1, 3); mi, ma = x.min(0), x.max(0)
            if ma[0]-mi[0] < .30 and abs((ma[0]+mi[0])/2) < .06 and ((mi[2] > 2.2 and mi[1] > .80) or (ma[2] < -2.35 and 1.0 < mi[1] < 1.9 and ma[1]-mi[1] < .30)): q[r] = False
            if ma[2] < -2.38 and mi[0] > .12 and ma[0] < .62 and ma[0]-mi[0] < .19 and mi[1] > 1.12 and ma[1] < 1.65: q[r] = False
        if i == 0: V.caisse.ajoute(P, F, 'rouge', 'arriere', N=N); continue
        if i in (1, 8, 10): V.caisse.ajoute(P, F, 'orange', 'clign_g', N=N); continue
        if i in (2, 7, 9): V.caisse.ajoute(P, F, 'orange', 'clign_d' if i != 2 else 'clign_g', N=N); continue
        if i == 3: V.caisse.ajoute(P, F, 'blanc', 'recul', N=N); continue
        if i == 11: V.caisse.ajoute(P, F, 'led', 'croisement', N=N); continue
        if mt == 'glass':
            if i in (6,): V.vitres.ajoute(P, F, 'verre_rouge', 'arriere', N=N); continue
            if i == 13: V.vitres.ajoute(P, F, 'verre_clair', N=N); continue
            petit = (c[:, 1] < .95) | (np.abs(c[:, 0]) > 1.08); V.vitres.ajoute(P, F[petit], 'verre_clair', N=N); V.vitres.ajoute(P, F[~petit], 'verre', N=N); continue
        mat = {'black_plastic': 'plastique', 'varnish': 'peinture', 'metal': 'satin', 'chrome': 'optique', 'mirror_left': 'miroir', 'mirror_right': 'miroir'}[mt]
        if i in (47, 48): peau.append((P, F[q]))
        if i == 49: mat = np.where(c[:, 2] > 1.95, 'plastique', 'satin')[q]
        if i == 51: mat = np.where((np.abs(c[:, 0]) < .8) & (c[:, 2] > 2.0), 'plastique', 'optique')[q]
        V.caisse.ajoute(P, F[q], mat, N=N)
    P0 = np.vstack([p for p, _ in peau]); of = np.cumsum([0]+[len(p) for p, _ in peau]); F0 = np.vstack([f+of[i] for i, (_, f) in enumerate(peau)]); V.peau = (P0, F0); R = Rayons(P0, F0); V.plaque((0, .62, 2.45), 1, cale=R); V.plaque((.24, .92, -2.35), -1, cale=R)
    for s, f in ((1, 'jour'), (-1, 'jour')): a = np.array([s*.70, 1.075, 2.375]); b = np.array([s*.93, 1.20, 2.12])
    V.soubassement((0, .33, 2.1), (0, .33, -2.35), .80)
    H = dict(zp=1.30, yt=1.44, demi=.92, z_pb=1.86, xc=.54, sol=.60, hanche=(.54, 1.02, .50), volant=(1.36, .98), incl_volant=36, z_ar=.10, ceinture=1.38, z_toit=(.12, 1.0), l_toit=.72, ref_toit=1.8, retro=None, sport=False, chic=False, dos_ar=(.08, 2.15))
    V.termine(H, V.peau); V.meta['toit'] = [0, 2.35, .4]; V.meta['capot'] = [1.95, 1.75]; V.reglages = dict(cibles=(11500, 2900, 460)); V.echelle_finale(.955); return V

def sportive():
    """Coupé à moteur central d'après « Car Concept » (Eric Chadwick / DGG, Khronos, CC-BY 4.0, sur une base CC0 de Unity Fan) ; écussons, pneus et plaques marqués retirés."""
    S = Source('CarConcept', ech=(.905, 1.045, 1.0)); dec = np.array([0, .005, -.235]); V = Vehicule('sportive'); V.roues_en(.885, 1.4855-.235, -1.315-.235, .368, .262, .275, 'multi', voie_ar=.90, etrier='etrier'); V.interieur = Lot(); peau = []
    M_ = {'Paint 1 Carmine': 'peinture', 'Paint 2 Carmine': 'laque', '': 'plastique', 'Interior 1': 'cuir', 'Interior 2': 'tissu', 'Interior 3 Carmine': 'cuir_beige', 'Panel Sides': 'plastique', 'Mechanical': 'dessous', 'Floormat': 'moquette', 'Hardware': 'satin', 'Dashboard': 'laque', 'Mirror': 'miroir'}
    for nom, m, P, N, F, U, C in S.pieces(1):
        if any(k in nom for k in ('Wheel', 'License', 'Emblem')) and 'Steering' not in nom: continue
        if any(k in nom for k in ('SteeringWheel', 'SteeringCylinder', 'SteeringEmblem', 'SteeringHandle')): continue
        P = P + dec; c = P[F].mean(1); t = m['nom']; k = 'avg' if 'BodyDoorL' in nom else 'avd' if 'BodyDoorR' in nom else None; D = V.porte(k).o if k else V.interieur if 'Interior' in nom else V.caisse; g = np.where(c[:, 0] > 0, 'g', 'd')
        if t == 'Glass': (V.porte(k).v if k else V.vitres).ajoute(P, F, 'verre' if c[:, 2].mean() > -.1 else 'verre_teinte', N=N); continue
        if t == 'Headlight': V.caisse.ajoute(P, F, 'led', 'croisement', N=N); continue
        if t == 'Brakelight': V.caisse.ajoute(P, F, 'rouge', 'arriere', N=N); continue
        if t == 'Signallight':
            for h in 'gd': V.caisse.ajoute(P, F[g == h], 'orange', 'clign_'+h, N=N)
            continue
        if t.startswith('Paint'): peau.append((P, F))
        D.ajoute(P, F, M_.get(t, 'plastique'), N=N)
    P0 = np.vstack([p for p, _ in peau]); of = np.cumsum([0]+[len(p) for p, _ in peau]); F0 = np.vstack([f+of[i] for i, (_, f) in enumerate(peau)]); R = Rayons(P0, F0); V.plaque((0, .30, 2.02), 1, l=.46, h=.10, cale=R); V.plaque((0, .345, -2.15), -1, cale=R)
    # clignotants avant et lame de jour, sous les phares ; bandeau rouge arrière
    for s, f in ((1, 'clign_g'), (-1, 'clign_d')): a = np.array([s*.46, .640, 2.03]); b = np.array([s*.72, .668, 1.86]); r = R.sc.run(np.array([[a[0], a[1], 3], [b[0], b[1], 3]], 'f4'), np.array([[0, 0, -1]]*2, 'f4'), query='DISTANCE'); a[2] = 3-r[0]+.002; b[2] = 3-r[1]+.002; V.caisse.ajoute(*tube([a, (a+b)/2 + [0, 0, .004], b], .0045, 6), 'orange', f)
    x = np.linspace(-.60, .60, 15); r = R.sc.run(np.stack([x, np.full(15, .80), np.full(15, -4)], 1).astype('f4'), np.tile([0., 0, 1], (15, 1)).astype('f4'), query='DISTANCE'); k = r < 3; V.caisse.ajoute(*tube(np.stack([x[k], np.full(k.sum(), .80), -4+r[k]-.003], 1), .009, 8), 'rouge', 'arriere')
    V.soubassement((0, .12, 1.95), (0, .14, -1.95), .62); s = V; s.caisse.verse(HB.passages(s.rp, s.R, s.W, 3, x_int=.52)); s.interieur2 = Lot(); s.interieur2.verse(s.interieur); s.caisse_int = None
    s.M_volant = M4(0, .72, .70) @ M4(rx=20) @ M4(ry=180); s.volant = HB.volant(3, True); main = lambda a: (s.M_volant @ np.array([.181*np.sin(np.radians(a)), .181*np.cos(np.radians(a)), 0, 1]))[:3]
    s.meta['conducteur'] = dict(bassin=[0, .33, .16], dossier=32, mains=[main(-65).round(3).tolist(), main(65).round(3).tolist()], volant=[0, .72, .70], incl_volant=20, pieds=[[-.08, .24, 1.22], [.09, .24, 1.24]], yeux=[0, .97, .0]); s.meta['toit'] = [0, 1.2, -.3]; s.meta['capot'] = [.98, .55]
    P, F, uv = quad((0, .815, .985), (-.135, 0, 0), (0, .040, .012), HB.ATLAS['compteur']); s.interieur.ajoute(P, F, 'ecran', 'compteur', uv=uv); s.interieur2.ajoute(P, F, 'ecran', 'compteur', uv=uv)
    for k, sg in (('avg', 1), ('avd', -1)): V.portes[k].pivot = [round(sg*.93, 3), .55, .72]
    V.reglages = dict(cibles=(10500, 2700, 430)); return V
def scooter():
    """Scooter d'après « SM Vintage Scooter 01 A » (SANYABEAST, CC-BY 4.0) ; plaque refaite, flancs blancs supprimés."""
    S = Source('91b031e0', sens=-1, ech=(.00248,)*3); V = Vehicule('scooter'); V.meta['longueur'] = 2.2; av, ar = np.array([.655, .230]), np.array([-.535, .218]); V.style = None; V.rp = [(0, av[1]+.004, av[0]), (0, av[1]+.004, av[0]), (0, ar[1]+.004, ar[0]), (0, ar[1]+.004, ar[0])]; V.R = .222; V.meta.update(rayonRoue=.222, empattement=1.19, voie=0, roues=[[0, .234, .655], [0, .234, .655], [0, .222, -.535], [0, .222, -.535]], deuxRoues=True)
    M_ = {'BODY_MAIN': 'peinture', 'RUBBER_A': 'pneu', 'LEATHER_A': 'cuir', 'BODY_SEC': 'satin', 'EMISSIVE_A': 'led', 'RUBBER_B': 'pneu', 'EMISSIVE_B': 'rouge', 'EMISSIVE_C': 'rouge', 'TEXTURED_PROPS': 'plastique', 'Cylinder__0': 'satin'}
    for nom, m, P, N, F, U, C in S.pieces(1):
        P = P + [0, .0045, 0]; t = m['nom']; mat = M_.get(t, 'satin'); feu = {'EMISSIVE_A': 'croisement', 'EMISSIVE_B': 'arriere'}.get(t, 'rien'); kk, l = composantes(P, F, 2e-4); ro = np.zeros(len(F), int)
        for j in range(kk):
            r = l == j; x = P[F[r]].reshape(-1, 3)
            for i, q in ((1, av), (3, ar)):
                if np.hypot(x[:, 2]-q[0], x[:, 1]-q[1]-.004).max() < .228 and np.abs(x[:, 0]).max() < .085: ro[r] = i
        if t == 'TEXTURED_PROPS': c = P[F].mean(1); k = c[:, 2] > -.6; F, ro = F[k], ro[k]
        if t == 'BODY_MAIN': mm = np.where(ro > 0, 'alu', 'peinture')
        else: mm = np.full(len(F), mat)
        for i in (0, 1, 3):
            for u in np.unique(mm[ro == i]): k = (ro == i) & (mm == u); V.caisse.ajoute(P, F[k], str(u), feu, roue=i, tourne=int(i > 0), N=N)
    V.plaque((0, .345, -.86), -1, l=.21, h=.13)
    for s, f in ((1, 'clign_g'), (-1, 'clign_d')):
        for z, y, x in ((-.80, .52, .10), (.40, .80, .17)): P, F = boite(s*x, y, z, .05, .032, .035, .012, 3, 1); V.caisse.ajoute(P, F, 'orange', f)
    V.meta['conducteur'] = dict(posture='scooter', bassin=[0, .82, -.22], dossier=4, mains=[[.29, .915, .21], [-.29, .915, .21]], volant=[0, .94, .27], incl_volant=70, pieds=[[.13, .37, .10], [-.13, .37, .10]], yeux=[0, 1.56, -.12]); V.meta['passager'] = dict(bassin=[0, .82, -.50]); V.reglages = dict(hero=False, cibles=(14000, 2300, 420), opts=dict(cible_v=10)); return V
def velo():
    """Vélo de ville d'après « bicycle » (CvO, CC-BY 4.0) ; couleurs refaites."""
    S = Source('e559f6bc', axe='x', ech=(1, 1, 1)); V = Vehicule('velo'); V.meta['longueur'] = 2.2; V.style = None; r = .337; V.R = r; av, ar = .555, -.535; V.rp = [(0, r, av)]*2 + [(0, r, ar)]*2; V.meta.update(rayonRoue=r, empattement=1.09, voie=0, roues=[[0, r, av]]*2 + [[0, r, ar]]*2, deuxRoues=True)
    for i, (nom, m, P, N, F, U, C) in enumerate(S.pieces(1)):
        ro = 3 if i in (10, 11, 12, 13) else 1 if i in (48, 49, 50, 51) else 0; mat = 'satin'; feu = 'rien'
        if i in (13, 50): mat = np.where(np.hypot(P[F].mean(1)[:, 1]-r, P[F].mean(1)[:, 2]-(ar if i == 13 else av)) > .307, 'pneu', 'alu')
        elif i in (18, 19, 20, 21, 24, 36, 45, 42): mat = 'plastique'
        elif i in (30, 0, 1, 47, 5, 9): mat = 'cuir'
        elif i in (35, 44): mat = 'peinture'
        elif i in (32, 34, 33): mat = 'plastique'
        elif i == 14: mat, feu = 'led', 'croisement'
        elif i == 43: mat, feu = 'rouge', 'arriere'
        V.caisse.ajoute(P, F, mat, feu, roue=ro, tourne=int(ro > 0), N=N)
    V.meta['conducteur'] = dict(posture='velo', bassin=[0, .95, -.28], dossier=-8, mains=[[.26, 1.15, .22], [-.26, 1.15, .22]], volant=[0, 1.12, .34], incl_volant=70, pieds=[[.12, .42, .04], [-.12, .16, -.10]], yeux=[0, 1.72, -.05]); V.reglages = dict(hero=False, cibles=(9000, 2000, 420)); return V
