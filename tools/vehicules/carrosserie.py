"""Atelier de carrosserie : une voiture dessinée par ses courbes (profil, plan, sections), maillée puis découpée au trait
(vitrages, portes, capot, coffre, boucliers, optiques, calandre). Dessins originaux, sans marque.
Repère : x à gauche, y en haut, z devant ; on travaille sur la moitié gauche, le reste par symétrie."""
import numpy as np
from volume import *
from maillage import *
from pieces import *
class Caisse:
    """Volume d'une caisse : W(y,z) demi-largeur, T(x,z) dessus (capot, ceinture, malle), Zf(x,y) nez, Zr(x,y) poupe, B(z) dessous ;
    cabine : Wg(y,z), R(x,z), pare-brise zpb(y) et lunette zlu(y) avec leur galbe. Tout se règle par attributs avant d'appeler f."""
    k_ep, k_av, k_ar, k_bas = .10, .26, .22, .06          # rayons : épaule, coins avant, coins arrière, dessous
    k_pav, k_mont, k_front, k_lun, k_becq = .15, .08, .10, .12, .06  # cabine : brancard, montant, haut de pare-brise, côtés et haut de lunette
    g_pb, g_lu = .28, .16                                # galbe du pare-brise et de la lunette (m par m²)
    flare, flare_l, dy_arche, k_arche = .012, .05, .01, .014
    k_union = staticmethod(lambda z: .04)
    ajouts, retraits = (), ()                            # volumes en plus ou en moins : [(fonction, k)]
    plis, creuses = (), ()                               # flancs : plis [(y(z), pente(z), rayon)] : au-dessus de la ligne la tôle rentre ; creux [(y(z), profondeur(z), hauteur)]
    bas_cab, pr = .62, None                              # la cabine ne descend pas sous le dessus de la caisse (pr : profil), sinon elle ressortirait devant ou derrière
    def __init__(s, R, Ra, av, ar, voie, larg):
        s.R, s.Ra, s.av, s.ar, s.voie, s.larg = R, Ra, av, ar, voie, larg; s.xin = voie-larg/2-.13; s.arches = [av, ar]
    def d_arche(s, y, z):
        """distance au bord du passage de roue le plus proche (négative dedans)"""
        d = np.full(np.shape(y), 9.0)
        for q in s.arches: d = np.minimum(d, np.hypot(y-s.R-s.dy_arche, z-q)-s.Ra)
        return d
    def flanc(s, y, z):
        w = s.W(y, z)
        for yc, a, r in s.plis: w = w - a(z)*r*pli((y-yc(z))/r)
        for yc, a, h in s.creuses: w = w - a(z)*np.exp(-((y-yc(z))/h)**2)
        d = s.d_arche(y, z); return w + s.flare*np.exp(-(np.maximum(d, 0)/s.flare_l)**2)*pas((y-.12)/.15)
    def corps(s, x, y, z):
        f = smax(x-s.flanc(y, z), (y-s.T(x, z))*.97, s.k_ep if not callable(s.k_ep) else s.k_ep(z)); f = smax(f, (z-s.Zf(x, y))*.95, s.k_av if not callable(s.k_av) else s.k_av(y)); f = smax(f, (s.Zr(x, y)-z)*.95, s.k_ar if not callable(s.k_ar) else s.k_ar(y)); return smax(f, s.B(z)-y, s.k_bas)
    def cabine(s, x, y, z):
        a = getattr(s, 'n_pb', .52); b = getattr(s, 'n_lu', .85); f = smax(x-s.Wg(y, z), (y-s.Rf(x, z))*.98, s.k_pav); f = smax(f, (z-s.zpb(y)+s.g_pb*x*x)*a, s.k_mont + (s.k_front-s.k_mont)*pas((s.k_front*2.2-(s.Rf(x, z)-y))/(s.k_front*2.2))); f = smax(f, (s.zlu(y)+s.g_lu*x*x-z)*b, s.k_lun + (s.k_becq-s.k_lun)*pas((.16-(s.Rf(x, z)-y))/.16)); return smax(f, (s.pr(z)-.075 if s.pr else s.bas_cab)-y, .03)
    def f(s, P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        r = smin(s.corps(x, y, z), s.cabine(x, y, z), s.k_union(z))
        for g, k in s.ajouts: r = smin(r, g(x, y, z), k)
        r = smax(r, -smax(s.d_arche(y, z), s.xin-x, .03), s.k_arche)
        for g, k in s.retraits: r = smax(r, -g(x, y, z), k)
        return r
    def maille(s, bornes, h=.008): P, N, F = maille(s.f, bornes, h, bavard=True); return P, N, F
_P2 = lambda c: (c.replace('*', 'g'), c.replace('*', 'd')) if isinstance(c, str) else c
class Plan:
    """Contour de la caisse vu de dessus, à une hauteur donnée : abscisse s depuis l'axe, et retour en 3D. sens = 1 avant, -1 arrière."""
    def __init__(s, C, y, sens, z0=.6, R=None):
        f = lambda P: C.corps(np.abs(P[:, 0]), P[:, 1], P[:, 2]); s.sens = sens; a = np.linspace(0, np.pi/2, 400);  # sans les passages de roue
        o = np.array([0, y, sens*z0]); L = []
        for t in a:
            d = np.array([np.sin(t), 0, sens*np.cos(t)]); r = np.linspace(.2, 2.6, 121); v = f(o+d*r[:, None]); k = np.argmax(v > 0); r0, r1 = r[max(k-1, 0)], r[k]
            for _ in range(22): m = (r0+r1)/2; q = f((o+d*m)[None])[0]; r0, r1 = (m, r1) if q < 0 else (r0, m)
            L.append(o+d*r0)
        L = redecoupe(np.array(L), pas=.004); s.L = L; s.s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = np.gradient(L, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; n = np.stack([-t[:, 2]*-sens, 0*t[:, 0], t[:, 0]*sens], 1)*1.0
        n = np.stack([t[:, 2]*-sens, 0*t[:, 0], t[:, 0]*sens], 1); s.n = lisse_ligne(n, 6); s.n /= np.linalg.norm(s.n, axis=1)[:, None]
        from scipy.spatial import cKDTree
        s.k = cKDTree(L[:, [0, 2]])
    def __call__(s, P, dist=False):
        """abscisse curviligne de points quelconques (projection sur le contour), et leur éloignement du contour"""
        Q = np.stack([np.abs(P[:, 0]), P[:, 2]], 1); i = s.k.query(Q)[1]; best = np.full(len(Q), 9.); o = np.zeros(len(Q)); A = s.L[:, [0, 2]]
        for j in (i-1, i):
            j = np.clip(j, 0, len(A)-2); a, b = A[j], A[j+1]; e = b-a; t = np.clip(((Q-a)*e).sum(1)/(e*e).sum(1), 0, 1); d = np.linalg.norm(a+e*t[:, None]-Q, axis=1); m = d < best; best[m] = d[m]; o[m] = (s.s[j]+t*(s.s[j+1]-s.s[j]))[m]
        return (o, best) if dist else o
    def a(s, u):
        """point du contour et normale sortante à l'abscisse u (u < 0 : côté droit)"""
        u = np.atleast_1d(np.asarray(u, float)); g = np.sign(u)+(u == 0); v = np.abs(u); p = np.stack([np.interp(v, s.s, s.L[:, k]) for k in range(3)], 1); n = np.stack([np.interp(v, s.s, s.n[:, k]) for k in range(3)], 1); p[:, 0] *= g; n[:, 0] *= g; return p, n
class Auto:
    """Assemble une voiture à partir de sa caisse : découpes et accessoires. Tout ce qui est ajouté par met() est doublé par symétrie."""
    def __init__(s, C, V, bornes, h=.008, y_av=.62, y_ar=.72):
        s.C, s.V = C, V; P, N, F = C.maille(bornes, h); s.p = Peau(P, N, F); s.T = (np.vstack([P, P*[-1, 1, 1]]), np.vstack([F, F[:, ::-1]+len(P)])); s.R = Rayons(*s.T); s.AV = Plan(C, y_av, 1); s.AR = Plan(C, y_ar, -1); s.demi = (P, F); s._trie()
    # ---- repères
    def _tir(s, o, d): o, d = np.atleast_2d(o).astype('f4'), np.atleast_2d(d).astype('f4'); r = s.R.sc.run(o, np.broadcast_to(d, o.shape).copy(), query='DISTANCE').astype(float); r = np.where(r > 50, np.nan, r); return o+np.broadcast_to(d, o.shape)*r[:, None]
    def normale(s, P): N = gradient(s.C.f, np.atleast_2d(P)); return N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    def bout(s, sens, u, y, prof=0.0):
        """point de la face avant (sens = 1) ou arrière (-1) à l'abscisse u et à la hauteur y, enfoncé de prof"""
        u, y = np.broadcast_arrays(np.atleast_1d(np.asarray(u, float)), np.asarray(y, float)); q, n = (s.AV if sens > 0 else s.AR).a(u); o = q+n*.8; o[:, 1] = y; p = s._tir(o, -n)
        k = np.isnan(p[:, 0]); p[k] = q[k]; p[k, 1] = y[k]; return p-s.normale(p)*np.asarray(prof).reshape(-1, 1) if np.any(prof) else p
    def cote(s, z, y, prof=0.0, g=1): z, y = np.broadcast_arrays(np.atleast_1d(np.asarray(z, float)), np.asarray(y, float)); p = s._tir(np.stack([np.full(len(z), g*2.0), y, z], 1), [-g, 0, 0]); return p-s.normale(p)*prof
    def dessus(s, x, z, prof=0.0): x, z = np.broadcast_arrays(np.atleast_1d(np.asarray(x, float)), np.asarray(z, float)); p = s._tir(np.stack([x, np.full(len(x), 4.0), z], 1), [0, -1, 0]); return p-s.normale(p)*prof
    def rupture(s, sens, u, seuil=.62, y0=.45, y1=1.05):
        """Hauteur où la face avant ou arrière bascule vers l'horizontale (arête du capot, dessus de l'aile), à l'abscisse u."""
        c = s.__dict__.setdefault('_rupt', {})
        if sens not in c:
            U = np.linspace(0, 1.5, 61); Y = np.linspace(y0, y1, 61); o = []
            for a in U: n = s.normale(s.bout(sens, np.full(61, a), Y)); k = np.flatnonzero(n[:, 1] > seuil); o.append(Y[max(k[0]-1, 0)] if len(k) else y1)
            c[sens] = (U, np.convolve(np.pad(o, 5, 'edge'), np.ones(11)/11, 'valid'))
        return np.interp(np.abs(u), *c[sens])
    # ---- dépôts symétriques
    def met(s, P, F, mat, feu='rien', piece='caisse', N=None, verre=False, inverse=False, uv=None, angle=40, option=0, couleur=None, seul=False):
        """Ajoute une forme à gauche et son miroir à droite. Dans feu et piece, * vaut g ou d."""
        P = np.asarray(P, float); F = np.asarray(F, np.int64)
        if not len(F): return
        F = F[:, ::-1] if inverse else F
        for c, (fe, pi, op) in enumerate(zip(_P2(feu), _P2(piece), _P2(option) if isinstance(option, str) else (option, option))):
            if c and seul: break
            Q, M, G = (P, N, F) if not c else (P*[-1, 1, 1], None if N is None else N*[-1, 1, 1], F[:, ::-1]); s.V.piece(pi, verre).ajoute(Q, G, mat, fe, N=M, uv=uv, angle=angle, option=op, couleur=couleur)
    def zone(s, nom, mat, feu='rien', piece='caisse', prof=0.0, verre=False, uv=None, option=0, couleur=None, vide=True, inverse=False):
        """Dépose une zone de la peau, éventuellement enfoncée de prof."""
        F = s.p.zone(nom)
        if not len(F): return
        P = s.p.P-s.p.N*(prof(s.p.P)[:, None] if callable(prof) else prof); s.met(P, F, mat, feu, piece, s.p.N if not inverse else -s.p.N, verre, inverse, uv(s.p.P) if callable(uv) else uv, option=option, couleur=couleur)
        if vide: s.p.Z[nom] = F[:0]
    def paroi(s, nom, f, val, prof, mat='noir', piece='caisse', eps=2.5e-4, dir=None):
        """Tranche rentrante sur le bord f = val d'une zone."""
        F = s.p.zone(nom)
        if len(F): v = np.abs(f(s.p.P)-val) < eps; P, G = s.p.tranche(F, lambda Q: v, prof, dir); s.met(P, G, mat, piece=piece, angle=25)
    def tube(s, L, r, mat, feu='rien', piece='caisse', n=6, seul=False, option=0, ferme=False, couleur=None): P, F = tube(np.asarray(L, float), r, n, ferme); s.met(P, F, mat, feu, piece, seul=seul, angle=60, option=option, couleur=couleur)
    def boite(s, c, t, mat, r=.004, piece='caisse', feu='rien', rot=None, seul=False, n=2, div=1, option=0, couleur=None):
        P, F = boite(0, 0, 0, *t, r, n, div)
        for a, d in (rot or []): P = tourne(P, a, d)
        s.met(P+np.asarray(c, float), F, mat, feu, piece, seul=seul, option=option, couleur=couleur)
    # ---- tri de départ : passages de roue et dessous
    def _trie(s):
        p, C = s.p, s.C; F = p.zone('peau'); c = p.P[F].mean(1); d = np.abs(C.d_arche(c[:, 1], c[:, 2])); nr = p.N[F].mean(1); zc = np.where(c[:, 2] > 0, C.av, C.ar); m = (d < .022) & (c[:, 0] < C.flanc(c[:, 1], c[:, 2])-.004) & ((c[:, 1]-C.R)*nr[:, 1]+(c[:, 2]-zc)*nr[:, 2] < 0); m |= (C.d_arche(c[:, 1], c[:, 2]) < -.015) & (c[:, 0] < C.flanc(c[:, 1], c[:, 2])-.06); p.Z['peau'] = F[~m]; p.Z['arche'] = F[m]
        p.coupe('arche', lambda P: P[:, 0]-(C.flanc(P[:, 1], P[:, 2])-.024), 'dessous', 'peau'); p.coupe('peau', lambda P: np.maximum(P[:, 1]-(C.B(P[:, 2])+.012), P[:, 0]-(C.flanc(P[:, 1]*0+.3, P[:, 2])-.10)), 'dessous'); F = p.zone('dessous'); u, i = np.unique(F, return_inverse=True); q, g = allege(p.P[u], i.reshape(-1, 3), .06); s.met(q, g, 'dessous', angle=50); p.Z['dessous'] = F[:0]
    # ---- vitrages
    def pare_brise(s, pts, r=.05, serig=.035, zmin=.1, sens=1, mat='verre', nom='pb', piece='caisse', haut_noir=0.0, jonc=None, vitre=None):
        """pts : demi-contour (x, y) vu de face, de bas en haut ; complété par symétrie."""
        q = np.array(pts, float); Q = np.vstack([q, q[::-1]*[-1, 1]]); f0 = Trace(Q, r); C = s.C; pan = (lambda P: P[:, 2]-C.zpb(P[:, 1])+C.g_pb*P[:, 0]**2) if sens > 0 else (lambda P: C.zlu(P[:, 1])+C.g_lu*P[:, 0]**2-P[:, 2]); f = lambda P: np.maximum(f0(P[:, 0], P[:, 1]), np.where(P[:, 2]*sens > (zmin if sens > 0 else .2), pan(P)*.7-.022, .5))
        s.p.coupe('peau', f, nom); s.paroi('peau', f, 0, .014, 'noir', piece); g0 = Trace(_retr(Q, serig, haut_noir), max(r-serig*.5, .02)); s.p.coupe(nom, lambda P: g0(P[:, 0], P[:, 1]), nom+'_v'); s.zone(nom, 'laque', piece=piece, prof=.004); s.zone(nom+'_v', mat, piece=piece, prof=.004, verre=True, option=vitre or ('pare_brise' if sens > 0 else 'lunette'), uv=lambda P: np.stack([np.maximum(-g0(P[:, 0], P[:, 1]), 0)+.0006, 0*P[:, 0]], 1)); s.__dict__['f_'+nom] = f; return f
    def lateral(s, dlo, montants=(), r=.035, jt=.016, jonc='laque', verres=('verre', 'verre_teinte'), pieces=('porte_av*', 'porte_ar*', 'caisse'), noms=('av*', 'ar*', 'c*'), zmax=1.2, prof=.005, r_jonc=.0045, mat_montant='laque', separe=None):
        """Vitres latérales. dlo : contour (z, y) ; montants : [(z au bas, z en haut, demi-largeur, coupe)] d'avant en arrière ; coupe = vrai si une porte s'arrête là."""
        f0 = Trace(dlo, r); D = np.array(dlo, float); yb, yh = D[:, 1].min(), D[:, 1].max(); p = s.p; f = lambda P: f0(P[:, 2], P[:, 1]); s.f_dlo = f; p.coupe('peau', lambda P: np.maximum(f(P), .30-P[:, 0]), 'dlo'); s.paroi('peau', f, 0, .02, 'noir'); g0 = Trace(_rentre(D, jt), max(r-jt*.6, .008))
        ax = [(lambda y, a=a, b=b: a+(b-a)*(y-yb)/(yh-yb)) for a, b, *_ in montants]; bor = [k for k, m in enumerate(montants) if m[3]]; s.axes_montants = [ax[k] for k in bor]
        def num(P):  # à quelle porte appartient un point
            n = np.zeros(len(P), int)
            for k in bor: n += P[:, 2] < ax[k](P[:, 1])
            return n
        g = lambda P: np.maximum.reduce([g0(P[:, 2], P[:, 1])]+[m[2]-np.abs(P[:, 2]-ax[k](P[:, 1])) for k, m in enumerate(montants)]); p.coupe('dlo', g, 'glaces')
        for k in bor: s.p.joint(['dlo'], lambda P, k=k: P[:, 2]-ax[k](P[:, 1]), {'dlo': 'dlo%d' % (k+1)}, .005)
        # après les joints, chaque morceau est reclassé par son centre
        L = [p.zone('dlo')]+[p.zone('dlo%d' % (k+1)) for k in bor]; F = np.vstack([q for q in L if len(q)]); n = num(p.P[F].mean(1)); s.paroi_dlo = []
        for k in range(len(bor)+1): p.Z['cadre%d' % k] = F[n == k]; pi = pieces[min(k, len(pieces)-1)]; Pq, G = p.tranche(p.Z['cadre%d' % k], None, .012); s.met(Pq, G, 'noir', piece=pi, angle=25); s.zone('cadre%d' % k, mat_montant, piece=pi)
        for k in range(9): p.Z.pop('dlo%d' % k, None)
        p.Z.pop('dlo', None); F = p.zone('glaces'); n = num(p.P[F].mean(1)); za = p.P[F].mean(1)[:, 2]
        for k in range(len(bor)+1): p.Z['g%d' % k] = F[n == k]; s.zone('g%d' % k, verres[min(k, len(verres)-1)], piece=pieces[min(k, len(pieces)-1)], prof=prof, verre=True, option=noms[min(k, len(noms)-1)], uv=lambda P: np.stack([np.maximum(-g(P), 0)+.0006, 0*P[:, 0]], 1))
        p.Z.pop('glaces', None)
        if jonc:  # baguette d'entourage, posée sur le bord de la tôle
            for b in p.boucles(p.zone('peau'), lambda Q: np.abs(f(Q)) < 2.5e-4, 30):
                L = lisse_ligne(redecoupe(p.P[b]+p.N[b]*.0005, pas=.022), 1); s.tube(L, r_jonc, jonc, n=6)
        return f
    # ---- lignes d'ouverture
    def ouvrant(s, nom, f, l=.0045, prof=.022, noms=('peau',), piece=None, prof_c=None):
        """Détache un panneau (porte, capot, malle, bouclier) : joint creux, tranches des deux côtés."""
        for n in noms: s.p.joint([n], f, nom, l)
        for n in noms: s.paroi(n, f, l/2, prof_c or prof, 'noir')
        s.paroi(nom, f, -l/2, prof, 'noir', piece or nom); return f
    def porte(s, nom, pts, r=.03, **k): f0 = Trace(pts, r); return s.ouvrant(nom, lambda P: np.maximum(f0(P[:, 2], P[:, 1]), .35-P[:, 0]), **k)
    def capot(s, pts, r=.06, zmin=.5, ymin=.45, **k):
        """pts : demi-contour (x, z) vu de dessus, de l'avant vers le pare-brise ; ymin : rien en dessous (le bouclier garde sa lèvre)."""
        q = np.array(pts, float); f0 = Trace(np.vstack([q, q[::-1]*[-1, 1]]), r); return s.ouvrant('capot', lambda P: np.maximum.reduce([f0(P[:, 0], P[:, 2]), zmin-P[:, 2], ymin-P[:, 1]]), **k)
    def bout_f(s, sens, pts, r=.02, lim=.9, sym=False, dmax=.13):
        """Fonction de découpe dans le repère (abscisse, hauteur) de la face avant ou arrière. dmax : éloignement permis du contour (évite de mordre sur le capot)."""
        q = np.array(pts, float); q[:, 0] = q[:, 0] if sym else np.where(q[:, 0] <= 1e-9, -.10, q[:, 0]); f0 = Trace(np.vstack([q, q[::-1]*[-1, 1]]) if sym else q, r); K = s.AV if sens > 0 else s.AR
        def f(P):
            m = P[:, 2]*sens > lim-.05; o = np.full(len(P), .5); u, d = K(P[m], True); o[m] = np.maximum.reduce([f0(u, P[m, 1]), lim-P[m, 2]*sens, d-dmax]); return o
        f.contour = f0; return f
    # ---- faces avant et arrière
    def creux(s, nom, sens, pts, r=.02, prof=.03, mat='plastique', paroi='plastique', sym=False, noms=('peau',), uv=False, feu='rien', cadre=None, r_cadre=.004, lim=.9, piece='caisse', couleur=None, biais=0.0):
        """Ouverture rentrée (calandre, prise d'air, logement) : fond décalé, parois, entourage facultatif."""
        f = s.bout_f(sens, pts, r, lim, sym)
        for n in noms: s.p.coupe(n, f, nom); s.paroi(n, f, 0, prof, paroi, piece)
        K = s.AV if sens > 0 else s.AR; s.cadre(nom, cadre, r_cadre, piece); s.zone(nom, mat, feu, piece, prof, uv=(lambda P: np.stack([K(P)*1.0, P[:, 1]], 1)) if uv else None, couleur=couleur); return f
    def cadre(s, nom, mat, r=.004, piece='caisse', prof=0.0):
        if mat:
            for b in s.p.boucles(s.p.zone(nom), lambda Q: Q[:, 0] > 1e-4, 12): s.tube(lisse_ligne(redecoupe(s.p.P[b]-s.p.N[b]*prof, pas=.018), 1), r, mat, piece=piece)
    def optique(s, nom, sens, pts, r=.016, prof=.055, verre='verre_clair', feu='rien', fond=None, noms=('peau',), lim=.9, piece='caisse', l=.003, verre_prof=.0015, lisse=False, borne=True, vitre=None):
        """Feu : glace affleurante, boîtier profond. Renvoie f(points (abscisse, hauteur), retrait) -> points 3D pour poser les sources."""
        fond = fond or ('optique_noire' if sens > 0 else 'optique'); pts = lisse_poly(pts) if lisse else np.array(pts, float)
        if borne: q = redecoupe(np.vstack([pts, pts[:1]]), pas=.05)[:-1]; pts = np.vstack([pts, q])[np.argsort(np.r_[np.arange(len(pts))*1.0, [_rang(pts, p) for p in q]], kind='stable')]; pts[:, 1] = np.minimum(pts[:, 1], s.rupture(sens, pts[:, 0])-.004)
        f = s.bout_f(sens, pts, r, lim)
        for n in noms: s.p.joint([n], f, nom, l); s.paroi(n, f, l/2, prof, 'noir', piece)
        s.paroi(nom, f, -l/2, prof, fond, piece); s.zone(nom, fond, piece=piece, prof=prof, vide=False); s.zone(nom, verre, feu, piece, prof=verre_prof, verre=True, option=('opt_av*' if sens > 0 else 'opt_ar*') if vitre is None else vitre, uv=lambda P: np.stack([np.maximum(-f(P), 0)+.0006, 0*P[:, 0]], 1)); return lambda q, e=.012: s.bout(sens, np.array(q, float)[:, 0], np.array(q, float)[:, 1], e)
    def lame(s, sens, q, e, r, mat='led', feu='jour', piece='caisse', n=6, aplati=1.0, borne=True):
        """Ligne lumineuse : q = points (abscisse, hauteur), e = retrait sous la glace, r = rayon."""
        q = np.array(q, float); q[0, 0] = 0 if q[0, 0] <= .055 else q[0, 0]; L = lisse_courbe(np.c_[q, np.zeros(len(q))], 5)[:, :2]; L = redecoupe(L, pas=.02); L[:, 1] = np.minimum(L[:, 1], s.rupture(sens, L[:, 0])-.012) if feu != 'rien' and borne else L[:, 1]; s.tube(s.bout(sens, L[:, 0], L[:, 1], e), r, mat, feu, piece, n)
    def projecteur(s, u, y, e, r, feu='croisement', sens=1, piece='caisse', anneau='alu', mat='led'):
        """Module rond : couronne, lentille bombée, tourné vers l'avant."""
        p = s.bout(sens, u, y, e)[0]; ax = lambda P: np.stack([P[:, 1], P[:, 2], P[:, 0]*sens], 1)
        P, F = revolution([(-.05, r*1.25), (.004, r*1.22), (.006, r*1.05), (-.004, r*1.0)], 20); s.met(ax(P)+p, F, anneau, piece=piece, inverse=sens < 0, angle=30); P, F = revolution([(-.006, r), (.004, r*.86), (.010, r*.55), (.0125, .0005)], 20); s.met(ax(P)+p, F, mat, feu, piece, inverse=sens < 0, angle=70)
    # ---- petites pièces
    def poignee(s, z, y, piece, long=.20, haut=.030, mat='peinture', type='barre'):
        """Poignée : cuvette sombre et barre galbée, calées sur la tôle."""
        q = s.cote([z-long*.42, z+long*.42], y); n = s.normale(s.cote(z, y))[0]; Z = np.linspace(-1, 1, 13); L = np.stack([np.interp(Z, [-1, 1], q[:, k]) for k in range(3)], 1); L = s.cote(L[:, 2], y)
        if type == 'barre':
            S = []
            for t, p in zip(Z, L): e = .004+.024*(1-abs(t)**4); S.append(p+n*(e-.004)+section_ronde(.012, haut*(1-.35*t*t), .005, 3)@np.array([n, [0, 1, 0]]))
            P, F = dehors(*loft(np.array(S))); s.met(P, F, mat, piece=piece, angle=60)
            u = np.linspace(0, 2*np.pi, 25)[:-1]; C2 = s.cote(z+long*.27*np.cos(u), y+haut*.62*np.sin(u)*1.15, -.0012); P = np.vstack([C2, C2.mean(0)]); F = np.array([(i, (i+1) % 24, 24) for i in range(24)]); s.met(P, F, 'noir', piece=piece, inverse=np.cross(P[1]-P[0], P[24]-P[0])@n < 0)
        else: s.met(*_plaque(s, z, y, long, haut, .004), mat, piece=piece, angle=50); s.met(*_plaque(s, z, y, long+.008, haut+.008, .0008), 'noir', piece=piece)
        P, F = revolution([(0, .008), (.0022, .0075), (.0026, .0004)], 12); k = s.cote(z-long*.5-.028, y)[0]; s.met(P@np.array([[1., 0, 0], [0, 1, 0], [0, 0, 1]])+k, F, 'satin', piece=piece)
    def retro(s, z, y, k=1.0, bas='laque', haut='peinture', dx=0.0):
        from vehicule import retroviseur
        a = s.cote(z, y)[0]+[dx, 0, 0]
        for c in (1, -1): M = np.diag([k, k, k, 1.]); M[:3, 3] = a*[c, 1, 1]; s.V.piece('retro_'+('g' if c > 0 else 'd')).verse(retroviseur(c, bas=bas, haut=haut), M)
    def essuie(s, balais, sens=1):
        """balais : [(x pivot, x bout, y pivot, y bout)] ; bras et raclette plaqués sur la vitre"""
        for xa, xb, ya, yb in balais:
            t = np.linspace(0, 1, 9); x, y = xa+(xb-xa)*t, ya+(yb-ya)*t; p = s._tir(np.stack([x, y, np.full(9, sens*4.0)], 1), [0, 0, -sens]); n = s.normale(p); u = [0, 0, 0]
            for q, e, r in ((slice(2, 9), .008, .0045), (slice(0, 6), .026, .006)): P, F = tube(p[q]+n[q]*e, r, 5); s.V.piece('caisse').ajoute(P, F, 'noir', angle=60)
    def trait(s, L, mat='noir', r=.0016, piece='caisse', ferme=False, seul=True): s.tube(L, r, mat, piece=piece, n=4, seul=seul, ferme=ferme)
    def trappe(s, z, y, d=.075, cote=-1, piece='caisse'):
        """Trappe à carburant : un simple trait, d'un seul côté."""
        a = np.linspace(0, 2*np.pi, 25)[:-1]; e = lambda v: np.sign(v)*np.abs(v)**.55; L = s.cote(z+d*e(np.cos(a)), y+d*e(np.sin(a)), .0006, cote); P, F = tube(L, .0019, 4, True); s.V.piece(piece).ajoute(P, F, 'noir', angle=60)
    def finit(s, piece='caisse', mat='peinture'): s.zone('peau', mat, piece=piece)
def allege(P, F, part):
    """Décime une forme peu visible (dessous, fonds) : garde environ part × triangles."""
    import fast_simplification as fs
    w = soude(P, 2e-5); _, pr = np.unique(w, return_index=True); Q = P[pr].astype('f4'); G = w[F]; G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])]; q, g = fs.simplify(Q, G.astype(np.uint32), target_reduction=1-part); return q.astype(float), g.astype(np.int64)
def dehors(P, F):
    """Oriente une forme fermée vers l'extérieur."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; return P, F if (a*np.cross(b, c)).sum() > 0 else F[:, ::-1]
def _rang(pts, p):
    """position d'un point le long d'un contour (numéro du côté + fraction)"""
    b, o = 9., 0.0
    for i in range(len(pts)): a, c = pts[i], pts[(i+1) % len(pts)]; e = c-a; t = np.clip((p-a)@e/max(e@e, 1e-12), 0, 1); d = np.linalg.norm(a+e*t-p); b, o = (d, i+t) if d < b-1e-9 else (b, o)
    return o
def _retr(Q, e, haut=0.0):
    from volume import _rentre
    q = _rentre(Q, e)
    if haut: m = q[:, 1] > q[:, 1].max()-.03; q[m, 1] -= haut
    return q
def _plaque(s, z, y, l, h, e):
    """Pastille aux coins ronds collée sur le flanc."""
    a = np.linspace(0, 2*np.pi, 29)[:-1]; k = lambda v, r: np.sign(v)*np.abs(v)**r; Z = z+l/2*k(np.cos(a), .35); Y = y+h/2*k(np.sin(a), .6); b = s.cote(Z, Y, .002); t = s.cote(z+(Z-z)*.97, y+(Y-y)*.90, -e); c = s.cote(z+(Z-z)*.5, y+(Y-y)*.4, -e*1.15); m = s.cote(z, y, -e*1.15); n = 28
    F = [(i, (i+1) % n, n+(i+1) % n) for i in range(n)]+[(i, n+(i+1) % n, n+i) for i in range(n)]+[(n+i, n+(i+1) % n, 2*n+(i+1) % n) for i in range(n)]+[(n+i, 2*n+(i+1) % n, 2*n+i) for i in range(n)]+[(2*n+i, 2*n+(i+1) % n, 3*n) for i in range(n)]; P = np.vstack([b, t, c, m]); F = np.array(F); q = np.cross(P[F[60, 1]]-P[F[60, 0]], P[F[60, 2]]-P[F[60, 0]]); return P, F if q[0] > 0 else F[:, ::-1]
from volume import _rentre
# ---------- équipements communs à toutes les voitures
def embleme(s, sens, y, k=1.0, forme=0, u=0.0):
    """Écusson inventé, sans rapport avec une marque : 0 confluence (deux fleuves), 1 colline, 2 losanges, 3 anneau barré."""
    p = s.bout(sens, u, y)[0]; n = s.normale(p)[0]; n = n/np.linalg.norm(n); ex = np.cross([0, 1, 0], n); ex /= np.linalg.norm(ex); ey = np.cross(n, ex); L = s.V.piece('coffre' if sens < 0 and 'coffre' in s.V.lots else 'capot' if s.emb_capot and sens > 0 else 'caisse'); w = lambda q, h=0.0: p+n*(.003+h)+k*(np.asarray(q, float)[:, 0:1]*ex+np.asarray(q, float)[:, 1:2]*ey)
    a = np.linspace(0, 2*np.pi, 25)[:-1]; o = np.stack([np.cos(a), np.sin(a)], 1)
    P, F = revolution([(-.004, .036*k), (.0015, .035*k), (.0025, .001)], 24); L.ajoute(P[:, 1:2]*ex+P[:, 2:3]*ey+P[:, 0:1]*n+p+n*.002, F, 'laque', angle=30)
    L.ajoute(*tube(w(o*.036, .0005), .0032*k, 6, True), 'satin', angle=60)
    t = {0: [[(-.021, .020), (-.010, .004), (0, -.006), (.001, -.027)], [(.021, .020), (.010, .004), (0, -.006)]], 1: [[(-.026, -.012), (-.012, .010), (-.003, -.004), (.007, .016), (.026, -.012)]], 2: [[(0, .022), (.012, 0), (0, -.022), (-.012, 0), (0, .022)], [(-.022, 0), (-.012, 0)], [(.022, 0), (.012, 0)]], 3: [[(-.030, 0), (.030, 0)], [(-.018, .014), (.018, .014)]]}[forme]
    for q in t: L.ajoute(*tube(w(lisse_courbe(np.c_[np.array(q), np.zeros(len(q))], 3)[:, :2], .002), .0030*k, 5), 'chrome', angle=60)
def plaque(s, sens, y, l=.52, h=.11, u=0.0, piece=None, prof=0.0, incl=None):
    """Plaque d'immatriculation posée devant la tôle (prof : fond du logement), inclinée comme elle ; le jeu y dessine les caractères (feu « plaque_n »)."""
    from habitacle import quad
    U, Y = np.meshgrid(np.linspace(-l/2, l/2, 9), np.linspace(-h/2, h/2, 3)); q = s._tir(np.stack([u+U.ravel(), y+Y.ravel(), np.full(U.size, sens*4.0)], 1), [0, 0, -sens]); n = s.normale(q[13:14])[0]; a = np.arctan2(n[1], n[2]*sens) if incl is None else incl; z = (q[:, 2]*sens+np.tan(a)*Y.ravel()).max()-prof+.004
    L = s.V.piece(piece or 'caisse'); P, F = boite(0, 0, 0, l+.016, h+.016, .010, .004, 2, 1); Q, G, uv = quad((0, 0, .0062), (l/2, 0, 0), (0, h/2, 0), (0, 0, 1, 1))
    for p, f, m, fe, w in ((P, F, 'plastique', 'rien', None), (Q, G, 'plaque', 'plaque_n', uv)): p = tourne(p, 'x', -np.degrees(a)); p = p if sens > 0 else p*[-1, 1, -1]; L.ajoute(p+[u, y, sens*z], f, m, fe, uv=w)
    s.V.meta.setdefault('plaques', []).append([round(float(v), 3) for v in (u, y, sens*z)]+[sens])
def equipe(s, ess=True, antenne=True, z_ant=None, camera=True, radars=(.46, .46), joints_toit=None, stop3=None, ess_ar=None):
    """Essuie-glaces, antenne, boîtier de caméra derrière le pare-brise, joints de toit, radars de stationnement, troisième feu stop."""
    C = s.C
    if ess: y0 = s.y_pb0; s.essuie([(.42, -.28, y0-.030, y0+.055), (-.16, -.60, y0-.030, y0+.105)])
    if antenne:
        z = z_ant if z_ant is not None else C.zr+.62; p = s.dessus(0, z)[0]; t = np.linspace(0, 1, 9); S = []
        for a in t: w = .030*(1-a)**.6*(.35+.65*np.sin(np.pi*min(1, a*1.2+.12))) + .002; l = .075*(1-a*.72); S.append([(w*np.cos(b), a*.052, -.045*a+l*np.sin(b)*(.62 if np.sin(b) > 0 else 1)) for b in np.linspace(0, 2*np.pi, 17)[:-1]])
        P, F = loft(np.array(S)); s.V.caisse.ajoute(P+p-[0, .004, 0], F[:, ::-1], 'peinture', angle=60)
    if camera: q = s._tir([[0, s.y_pb1-.075, 4]], [0, 0, -1])[0]; n = s.normale(q)[0]; P, F = boite(0, 0, 0, .12, .035, .11, .012, 2, 1); P = tourne(P, 'x', -np.degrees(np.arctan2(n[1], n[2]))+90 if 0 else 28); s.V.caisse.ajoute(P+q-n*.045, F, 'noir')
    if joints_toit:
        x, za, zb = joints_toit; Z = np.linspace(za, zb, 24); s.tube(s.dessus(np.full(24, x), Z, .0006), .0024, 'noir', n=4)
    for sens, y, us in ((1, radars[0], (.28, .72)), (-1, radars[1], (.28, .72))):
        if y:
            for u in us:
                p = s.bout(sens, u, y)[0]; n = s.normale(p)[0]; ex = np.cross([0, 1, 0], n); ex /= np.linalg.norm(ex); ey = np.cross(n, ex); P, F = revolution([(-.001, .0125), (.0012, .0115), (.0014, .001)], 14); s.met(P[:, 1:2]*ex+P[:, 2:3]*ey+P[:, 0:1]*n+p, F, 'plastique', piece='pc_av' if sens > 0 else 'pc_ar', angle=30)
    if stop3: y, w = stop3; q = s._tir([[x, y, -4] for x in np.linspace(-w, w, 9)], [0, 0, 1]); s.V.piece('coffre').ajoute(*tube(q-[0, 0, .001], .006, 6), 'rouge', 'stop')
    if ess_ar: xa, xb, ya, yb_ = ess_ar; t = np.linspace(0, 1, 8); p = s._tir(np.stack([xa+(xb-xa)*t, ya+(yb_-ya)*t, np.full(8, -4.0)], 1), [0, 0, 1]); n = s.normale(p); L = s.V.piece('coffre'); L.ajoute(*tube(p[1:]+n[1:]*.008, .0045, 5), 'noir', angle=60); L.ajoute(*tube(p[:6]+n[:6]*.02, .007, 6), 'noir', angle=60); L.ajoute(*boite(*(p[0]+n[0]*.01), .045, .045, .03, .012, 2, 1), 'noir')
def echappement(s, u, y=None, r=.035, double=False, aplati=1.0, mat='chrome', dz=.035):
    """Sorties d'échappement sous le bouclier arrière."""
    z = s.C.zr+dz; y = y or s.C.B(s.C.zr+.2)[0]+.03
    for du in ((-.045, .045) if double else (0,)): P, F = revolution([(-.12, r*.9), (0, r), (.006, r*.97), (.004, r*.86), (-.10, r*.82), (-.10, .001)], 22); s.met(np.stack([P[:, 1]*1.25/aplati**.5, P[:, 2]*aplati, -P[:, 0]], 1)+[u+du, y, z], F, np.where(P[F].mean(1)[:, 0] < -.09, 'noir', mat), piece='pc_ar', angle=35, inverse=True)
def filet(s, morceaux, y, e, r, mat, n=6):
    """Baguette de flanc, coupée aux portes : morceaux = [(z avant, z arrière, pièce), …] ; e : saillie devant la tôle (m)."""
    for a, b, pi in morceaux: s.tube(s.cote(np.linspace(a, b, max(4, int(abs(a-b)/.08)+2)), y, -e), r, mat, piece=pi, n=n)
def pastilles(s, sens, u, y, l=.14, h=.022, mat='rouge', piece='pc_ar', feu='rien'): L = s.bout(sens, np.linspace(u-l/2, u+l/2, 7), y, -.0005); s.tube(L, h/2.4, mat, feu, piece, 6)
Auto.embleme, Auto.plaque, Auto.equipe, Auto.echappement, Auto.pastilles, Auto.filet = embleme, plaque, equipe, echappement, pastilles, filet; Auto.emb_capot = False; Auto.y_pb0, Auto.y_pb1 = .96, 1.38
# ---------- dessous du capot, coffre, habitacle, articulations
def compartiment(s, detail=3, arriere=False, y0=.24, hybride=False):
    """Moteur, batterie, bocaux et durites : visibles quand le capot s'ouvre ou s'arrache."""
    C = s.C; L = Lot(); za, zb = (C.av-.34, C.zf-.30) if not arriere else (C.ar-.40, C.ar+.45); zc, lz = (za+zb)/2, abs(zb-za); yt = float(C.pr(np.array([zc]))[0])-.10; r = 2 if detail == 3 else 1
    def b(x, y, z, sx, sy, sz, mat, c=None, e=.012): P, F = boite(x, y, z, sx, sy, sz, min(e, sx/3, sy/3, sz/3), r if detail == 3 else 0 or 1, 1); L.ajoute(P, F, mat, couleur=c)
    b(0, y0, zc, 1.16, .05, lz, 'dessous'); b(.02, (y0+yt)/2-.02, zc-.03, .62, yt-y0-.06, lz*.62, 'acier', (.10, .10, .105)); b(.02, yt-.045, zc-.03, .56, .07, lz*.50, 'plastique'); b(.42, yt-.13, zc-.10, .20, .19, .26, 'plastique', (.02, .02, .022)); b(-.45, yt-.10, zc+.02, .17, .16, .30, 'plastique')
    b(0, (y0+yt)/2, zb-.03, 1.02, yt-y0-.10, .05, 'noir')
    if detail == 3:
        for x, z, c in ((-.42, zc-.20, (.55, .52, .30)), (-.30, zc+.20, (.02, .10, .35)), (.44, zc+.16, (.42, .10, .02))): P, F = revolution([(-.06, .055), (.03, .055), (.045, .034), (.062, .033), (.063, .001)], 14); L.ajoute(np.stack([P[:, 1], P[:, 0], -P[:, 2]], 1)+[x, yt-.09, z], F, 'plastique', couleur=c)
        for q in ([(.30, yt-.03, zc+.12), (.36, yt+.01, zc), (.20, yt+.0, zc-.18), (.02, yt-.02, zc-.24)], [(-.28, yt-.05, zc-.12), (-.40, yt-.0, zc+.02), (-.36, yt-.05, zb-.06)], [(.10, yt-.02, zb-.05), (.22, yt+.0, zb-.12), (.30, yt-.05, zc+.10)]): L.ajoute(*tube(lisse_courbe(q, 5), .021, 8), 'noir', angle=60)
        for k in range(4): b(-.16+k*.12, yt-.005, zc-.03, .07, .02, lz*.40, 'alu_noir')
    return L
def structure(s, detail=2):
    """Derrière les pare-chocs : poutre d'acier, absorbeurs, longerons, radiateur ; ce qu'on voit quand un pare-chocs tombe."""
    C = s.C; L = Lot(); y = .31+C.R*.48; l = min(.66, C.d*.78)
    def b(x, y, z, sx, sy, sz, mat, c=None, e=.008): P, F = boite(x, y, z, sx, sy, sz, min(e, sx/3, sy/3, sz/3), 1, 1); L.ajoute(P, F, mat, couleur=c)
    for g, z in ((1, C.zf), (-1, C.zr)):
        n = 13 if detail == 2 else 7; P, F = tube(s.bout(g, np.linspace(-l, l, n), y, .085), .042, 8 if detail == 2 else 5); L.ajoute(P, F, 'acier', couleur=(.23, .23, .24), angle=60); P, F = tube(s.bout(g, np.linspace(-l*.82, l*.82, n), y-.15, .10), .016, 6 if detail == 2 else 4); L.ajoute(P, F, 'noir', angle=60)
        for x in (.44, -.44): b(x, y, z-g*.31, .085, .11, .30, 'acier', (.16, .16, .17)); detail == 2 and [b(x, y, z-g*(.20+k*.035), .10, .125, .008, 'acier', (.20, .20, .21), .003) for k in range(4)]
        if g > 0:
            b(0, y, z-.36, .82, .37, .035, 'alu_noir', (.075, .078, .082))
            if detail == 2: [b(0, y-.155+k*.0345, z-.338, .78, .007, .012, 'alu', (.30, .30, .31), .002) for k in range(10)]; [b(x, y, z-.345, .035, .40, .05, 'plastique', (.02, .02, .022)) for x in (.425, -.425)]
        else: b(0, y+.05, z+.24, min(1.30, C.d*1.55), .40, .02, 'peinture')
    return L
def soute(s, z0, z1, y0, y1, w, mat='moquette'):
    """Coffre à bagages : bac ouvert vers le haut et l'arrière."""
    L = Lot(); P = np.array([[x, y, z] for x in (-w, w) for y in (y0, y1) for z in (z0, z1)], float); F = [(0, 4, 5), (0, 5, 1), (0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 2, 6), (0, 6, 4)]; L.ajoute(P, F, mat, angle=20); L.ajoute(P, np.array(F)[:, ::-1], mat, angle=20); return L
def interieur(s, H, moteur=True, coffre=None, arriere=False):
    """Pose l'habitacle dans la carrosserie. H : seulement ce qui change par rapport aux cotes moyennes, exprimées à partir de la ceinture et du pare-brise."""
    C, V = s.C, s.V; yb = H.pop('yb', s.y_pb0-.02); D = dict(zp=.50, yt=yb-.02, demi=C.d-.20, z_pb=.90, xc=.36, sol=.235, hanche=(.36, .46, -.16), volant=(.835, .24), incl_volant=24, z_ar=-1.15, ceinture=yb-.03, z_toit=(-1.30, .12), l_toit=.50, ref_toit=1.05, banquette=(-.98, .47), retro=(0, 1.27, .32)); D.update(H)
    if 'plage' in D and D['plage'] is None: D.pop('plage')
    V.portes_z = s.__dict__.get('portes_z'); V.termine(D, s.T, passages=False)
    if moteur: V.interieur.verse(compartiment(s, 3, arriere)); V.interieur2.verse(compartiment(s, 1, arriere))
    V.interieur.verse(structure(s, 2)); V.interieur2.verse(structure(s, 1))
    if coffre: q = soute(s, *coffre); V.interieur.verse(q); V.interieur2.verse(q)
def articulations(s, capot=None, coffre=None, av=None, ar=None, coulissante=False):
    """Charnières. capot, coffre : (y, z) ; av, ar : z du bord avant de chaque porte."""
    C, V = s.C, s.V; m = V.meta
    if capot and 'capot' in V.lots: V.articule('capot', (0,)+tuple(capot), (1, 0, 0), -.95)
    if coffre and 'coffre' in V.lots: V.articule('coffre', (0,)+tuple(coffre[:2]), (1, 0, 0), coffre[2] if len(coffre) > 2 else 1.30)
    for k, z in (('porte_av', av), ('porte_ar', ar)):
        if z is None: continue
        x = float(C.flanc(np.array([.55]), np.array([z]))[0])-.035
        for g, c in ((1, 'g'), (-1, 'd')):
            if k+c in V.lots: V.articule(k+c, (g*x, .55, z), (0, 0, 1) if coulissante and k == 'porte_ar' else (0, 1, 0), 1.0 if coulissante and k == 'porte_ar' else -g*1.12)
    x = C.d*.8
    if 'pc_av' in V.lots: V.articule('pc_av', (x, .55, C.zf-.30), (0, 0, 1), .22)
    if 'pc_ar' in V.lots: V.articule('pc_ar', (-x, .55, C.zr+.30), (0, 0, 1), -.22)
    for g, c in ((1, 'g'), (-1, 'd')):
        if 'retro_'+c in V.lots: L = V.lots['retro_'+c][0].fond()['P']; V.articule('retro_'+c, (float(np.abs(L[:, 0]).min())*g, float(L[:, 1].mean()), float(L[:, 2].mean())), (0, 1, 0), g*1.2)
    m['toit'] = [0, round(float(s.dessus(0, -.2)[0, 1]), 3), -.2]; m['capot'] = [round(s.y_pb0+.20, 3), round(C.av-.70, 3)]
Auto.interieur, Auto.articulations = interieur, articulations
