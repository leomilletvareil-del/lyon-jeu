"""Atelier des engins qui ne sont pas des voitures : deux-roues, bateaux, hélicoptère… Tubes, pièces tournées, boîtes arrondies et volumes lisses (volume.py), posés dans un Vehicule.
Repère : x à gauche, y en haut, z devant, sol y = 0. Dans feu, piece et option, * vaut g ou d quand la forme est posée des deux côtés."""
import numpy as np
from vehicule import *
from volume import *
import volume as VO
def _d(n, c): return n.replace('*', 'gd'[c]) if isinstance(n, str) else n
def repere(a, b):
    """Base dont l'axe x va de a à b : matrice 3×3 (colonnes)."""
    d = np.asarray(b, float)-np.asarray(a, float); d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0]); u = u if np.linalg.norm(u) > 1e-3 else np.cross(d, [0, 0, 1]); u /= np.linalg.norm(u); return np.stack([d, np.cross(u, d), u], 1)
def branche(phi, r0, r1, w0, w1, e0, e1, dphi=0.0, n=5, x0=0.0, x1=0.0, k=2, c=1.0):
    """Branche de roue : section arrondie (épaisseur e, largeur w) du rayon r0 au rayon r1. c : creux au milieu."""
    S = []
    for t in np.linspace(0, 1, n):
        r, a = r0+(r1-r0)*t, phi+dphi*t; m = 1-(1-c)*np.sin(np.pi*t); w, e = (w0+(w1-w0)*t)*m, e0+(e1-e0)*t; q = section_ronde(e, w, min(e, w)*.38, k); S.append(np.array([x0+(x1-x0)*t, r*np.cos(a), r*np.sin(a)])+q[:, :1]*[1., 0, 0]+q[:, 1:]*np.array([0, -np.sin(a), np.cos(a)]))
    return loft(S)
class Forme(VO.Peau):
    """Volume lisse à découper puis à déposer zone par zone."""
    def __init__(s, E, P, N, F, moitie): super().__init__(P, N, F); s.E, s.moitie = E, moitie
    def pose(s, zones, piece=None, feu=None, option=0, prof=None, verre=()):
        """zones : { nom: matière } ; feu, prof : { nom: … }"""
        for n, m in zones.items():
            F = s.zone(n)
            if not len(F): continue
            p = (prof or {}).get(n, 0.0); u, i = np.unique(F, return_inverse=True); s.E.pose(s.P[u]-s.N[u]*p, i.reshape(-1, 3), m, (feu or {}).get(n, 'rien'), piece, N=s.N[u], cotes='gd' if s.moitie else 'c', option=option, verre=n in verre)
        return s
    def fente(s, nom, f, l=.004, prof=.012, mat='noir', piece=None):
        """Joint sombre le long de f = 0 : retire une bande et ajoute les deux parois."""
        s.coupe(nom, lambda P: np.abs(f(P))-l/2, '_f'); F = s.zone(nom); v = np.abs(np.abs(f(s.P))-l/2) < 3e-4; P, G = s.tranche(F, lambda Q: v, prof); s.E.pose(P, G, mat, piece=piece, cotes='gd' if s.moitie else 'c', angle=25); s.Z['_f'] = s.Z['_f'][:0]; return s
    # ---- habillage : baies vitrées, renfoncements, vantaux (f : fonction signée, négative dans la découpe)
    def baie(s, f, option, mat='verre', cadre='laque', piece=None, bord=.03, prof=.008, src='peau', feu='rien', fond=None):
        s.coupe(src, f, '_c'); g = lambda P: f(P)+bord; s.coupe('_c', g, '_v'); c = 'gd' if s.moitie else 'c'
        if cadre: s.pose({'_c': cadre}, piece=piece, prof={'_c': -.002})
        s.Z['_c'] = s.zone('_c')[:0]; F = s.zone('_v')
        if len(F): u, i = np.unique(F, return_inverse=True); s.E.pose(s.P[u]-s.N[u]*prof, i.reshape(-1, 3), mat, feu, piece, N=s.N[u], cotes=c, verre=mat.startswith('verre'), option=option, uv=np.stack([np.maximum(-g(s.P[u]), 0)+.0006, 0*u], 1)); fond and s.E.pose(s.P[u]-s.N[u]*(prof+fond[1]), i.reshape(-1, 3), fond[0], piece=piece, N=s.N[u], cotes=c)
        s.Z['_v'] = F[:0]; return s
    def rentre(s, f, prof, mat, paroi='plastique', piece=None, feu='rien', uv=None, src='peau', couleur=None):
        """Renfoncement : fond décalé de prof, parois."""
        s.coupe(src, f, '_r'); F = s.zone('_r'); c = 'gd' if s.moitie else 'c'
        if len(F): P, G = s.tranche(F, None, prof); s.E.pose(P, G, paroi, piece=piece, cotes=c, angle=25, inverse=True); u, i = np.unique(F, return_inverse=True); s.E.pose(s.P[u]-s.N[u]*prof, i.reshape(-1, 3), mat, feu, piece, N=s.N[u], cotes=c, couleur=couleur, uv=None if uv is None else uv(s.P[u]))
        s.Z['_r'] = F[:0]; return s
    def vantail(s, f, nom, l=.006, prof=.02, src='peau'):
        """Détache un panneau ouvrant : joint creux ; la zone porte le nom de sa pièce."""
        s.fente(src, f, l, prof); s.coupe(src, f, nom); return s
def bloc(plan, pts, r=.03, lim=0.0, sens=1):
    """Fonction de découpe : plan 'x' (flanc : points (z, y), côté sens) ou 'z' (face : points (x, y), du côté sens de lim)."""
    t = Trace(pts, r); return (lambda P: np.maximum(t(P[:, 2], P[:, 1]), lim-P[:, 0]*sens)) if plan == 'x' else (lambda P: np.maximum(t(P[:, 0], P[:, 1]), lim-P[:, 2]*sens))
def rect(a, b, c, d): return [(a, c), (a, d), (b, d), (b, c)]
class Engin:
    def __init__(s, nom): s.V = Vehicule(nom); s.V.style = None; s.V.R = s.V.W = s.V.Rj = .2; s.V.rp = []; s.pc = 'caisse'; s.roue = s.tourne = 0; s.V.A = s
    def pose(s, P, F, mat, feu='rien', piece=None, N=None, cotes='c', verre=False, option=0, uv=None, angle=40, inverse=False, couleur=None):
        P = np.asarray(P, float); F = np.asarray(F, np.int64)
        if not len(F): return
        F = F[:, ::-1] if inverse else F
        for c in ((0, 1) if cotes == 'gd' else (0,) if cotes in 'gc' else (1,)):
            Q, M, G = (P, N, F) if not c else (P*[-1, 1, 1], None if N is None else N*[-1, 1, 1], F[:, ::-1]); s.V.piece(_d(piece or s.pc, c), verre).ajoute(Q, G, mat, _d(feu, c), roue=s.roue, tourne=s.tourne, N=M, uv=uv, angle=angle, option=_d(option, c), couleur=couleur)
    # ---- pièces simples
    def tube(s, L, r, mat, n=8, lisse=0, ferme=False, **k):
        L = np.asarray(L, float); m = len(L); r = np.broadcast_to(np.asarray(r, float), (m,))
        if lisse and m > 2: r = np.interp(np.linspace(0, m-1, (m-1)*lisse+1), np.arange(m), r); L = lisse_courbe(L, lisse)
        s.pose(*tube(L, r, n, ferme), mat, angle=60, **k)
    def tour(s, prof, a, b, mat, n=24, **k):
        """Pièce tournée : profil [(x, r)…] le long de l'axe a -> b (x compté depuis a)."""
        P, F = revolution(prof, n); s.pose(np.asarray(a, float)+P @ repere(a, b).T, F, mat, **k)
    def cyl(s, a, b, r, mat, n=20, r2=None, ch=.0025, **k): L = np.linalg.norm(np.subtract(b, a)); q = r if r2 is None else r2; ch = min(ch, L*.3, r*.5); s.tour([(0, 0), (0, r-ch), (ch, r), (L-ch, q), (L, q-ch), (L, 0)], a, b, mat, n, angle=50, **k)
    def boite(s, c, t, mat, r=.004, rot=(), n=2, div=1, **k):
        P, F = boite(0, 0, 0, *t, r, n, div)
        for a, d in rot: P = tourne(P, a, d)
        s.pose(P+np.asarray(c, float), F, mat, **k)
    def profile(s, pts, x0, x1, mat, ch=.003, **k):
        """Plaque découpée : contour (z, y) extrudé de x0 à x1, arêtes cassées."""
        q = np.array(pts, float); a = (q[:, 0]*np.roll(q[:, 1], -1)-np.roll(q[:, 0], -1)*q[:, 1]).sum(); q = q if a < 0 else q[::-1]; c = VO._rentre(q, ch); S = [np.stack([np.full(len(q), x), p[:, 1], p[:, 0]], 1) for x, p in ((x0, c), (x0+ch, q), (x1-ch, q), (x1, c))]; P, F = loft(S); s.pose(P, F, mat, angle=35, **k)
    def cadre(s, c, u, v, mat='ecran', feu='rien', uv=(0, 0, 1, 1), **k): T, Z, w = HB.quad(c, u, v, uv); s.pose(T, Z, mat, feu, uv=w, **k)
    def ressort(s, a, b, r, e, tours, mat, n=5):
        t = np.linspace(0, 1, int(tours*10)+1); B = repere(a, b); L = np.linalg.norm(np.subtract(b, a)); s.tube(np.asarray(a, float)+np.stack([t*L, r*np.cos(t*tours*2*np.pi), r*np.sin(t*tours*2*np.pi)], 1) @ B.T, e, mat, n)
    # ---- volumes lisses
    def volume(s, f, bornes, h=.007, moitie=True): P, N, F = maille(f, bornes, h, moitie=moitie); return Forme(s, P, N, F, moitie)
    def coque(s, sections, haut, bas, av, ar, r=.04, h=.007, rz=None, plus=None, lisse=(.02, .05), moitie=True):
        """Corps décrit par ses demi-largeurs : sections [(z, [(y, x)…])…], profils haut(z), bas(z), bouts av(y), ar(y) (nombres ou points)."""
        W = Nappe([(z, q) for z, q in sections], *lisse); c = lambda q, l=.02: (lambda t, q=q: np.full(np.shape(t), float(q))) if np.isscalar(q) else Courbe(q, l); H, B, V, R = c(haut), c(bas), c(av), c(ar); rz = rz or r
        def f(P):
            x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; d = smax(smax(x-W(y, z), y-H(z), r), B(z)-y, r); d = smax(smax(d, z-V(y), rz), R(y)-z, rz); return plus(d, x, y, z) if plus else d
        zs = [q[0] for q in sections]; ys = [p[0] for _, q in sections for p in q]; xs = max(p[1] for _, q in sections for p in q); vh = [q if np.isscalar(q) else max(p[1] for p in q) for q in (haut, av)]; vb = [q if np.isscalar(q) else min(p[1] for p in q) for q in (bas, ar)]; s.dernier = f; return s.volume(f, ((0 if moitie else -xs-.03, vb[0]-.03, vb[1]-.03), (xs+.03, vh[0]+.03, vh[1]+.03)), h, moitie)
    def oeuf(s, c, R, mat, p=2.6, h=.006, coupe=None, moitie=False, **k):
        """Superellipsoïde plein (boîtier de phare, rétroviseur, carter…)."""
        c, R = np.asarray(c, float), np.asarray(R, float); f = lambda P: ((np.abs((P-c)/R)**p).sum(1)**(1/p)-1)*R.min(); f2 = f if coupe is None else (lambda P: smax(f(P), coupe(P), .006)); v = s.volume(f2, (c-R-.02, c+R+.02), h, moitie); v.pose({'peau': mat}, **k); return v
    # ---- roues
    def pneu(s, R, Rj, W, z, y, n=40, plat=.55, x=0.0):
        """Pneu rond de deux-roues ; plat : rapport de rondeur de la bande."""
        h = R-Rj; a = np.linspace(-1, 1, 11); p = [(-.30*W, Rj-.003), (-.40*W, Rj+.10*h)]+[(.5*W*t, R-h*plat*(1-np.sqrt(np.maximum(1-(t*.985)**2, 0)))) for t in a]+[(.40*W, Rj+.10*h), (.30*W, Rj-.003)]; P, F = revolution(p, n); s.pose(P+[x, y, z], F, 'pneu', angle=55)
    def jante(s, Rj, W, z, y, mat='alu_noir', n=40, creux=.030, x=0.0, lisere=None):
        w = W*.36; p = [(-w, Rj-.006), (-w, Rj+.004), (-w+.006, Rj+.004), (-w+.010, Rj-.012), (-w*.45, Rj-creux), (w*.45, Rj-creux), (w-.010, Rj-.012), (w-.006, Rj+.004), (w, Rj+.004), (w, Rj-.006), (w*.55, Rj-creux-.008), (-w*.55, Rj-creux-.008), (-w, Rj-.006)]; P, F = revolution(p, n); s.pose(P+[x, y, z], F, mat, angle=40)
        if lisere:
            for c in (1, -1): P, F = revolution([(c*(w+.0006)-.0005, Rj-.004), (c*(w+.0006)-.0005, Rj+.001), (c*(w+.0006)+.0005, Rj+.001), (c*(w+.0006)+.0005, Rj-.004)], n); s.pose(P+[x, y, z], F, lisere)
    def moyeu(s, r, L, z, y, mat='alu_noir', axe=.010, x=0.0): s.tour([(-L/2, 0), (-L/2, r*.75), (-L/2+.008, r), (-L*.22, r*.72), (L*.22, r*.72), (L/2-.008, r), (L/2, r*.75), (L/2, 0)], (x, y, z), (x+1, y, z), mat, 24)
    def disque(s, x, r0, r1, z, y, trous=24, mat='disque', etoile='alu_noir', n=44):
        P, F = revolution([(-.0022, r0), (-.0022, r1), (.0022, r1), (.0022, r0), (-.0022, r0)], n); s.pose(P+[x, y, z], F, mat, angle=30)
        for k in range(6): s.pose(*(lambda q: (q[0]+[x, y, z], q[1]))(branche(k*np.pi/3+.2, .028, r0+.008, .022, .014, .005, .005, .28, 4)), etoile)
        if trous:
            for j, r in ((0, r0+(r1-r0)*.32), (1, r0+(r1-r0)*.68)):
                for i in range(trous):
                    a = 2*np.pi*(i+j*.5)/trous; c = np.array([0, r*np.cos(a), r*np.sin(a)]); t = np.linspace(0, 2*np.pi, 7)[:-1]
                    for q in (1, -1): p = np.stack([np.full(6, x+q*.0026), y+c[1]+.0042*np.cos(t), z+c[2]+.0042*np.sin(t)], 1); s.pose(p, [(0, i1, i1+1) if q > 0 else (0, i1+1, i1) for i1 in range(1, 5)], 'noir')
    def etriers(s, x, z, y, R, ang, mat='etrier', cote=1, L=.095, pistons=2):
        a = np.radians(ang); c = np.array([x, y+R*np.cos(a), z+R*np.sin(a)]); P, F = boite(0, 0, 0, .062, .046, L, .012, 3, 2); P[:, 1] -= .28*P[:, 2]**2/.05; P = tourne(P, 'x', ang); s.pose(P+c, F, mat)
        for k in range(pistons): d = (k-(pistons-1)/2)*L*.46; q = c+np.array([0, -np.sin(a)*d, np.cos(a)*d]); s.cyl(q, q+[cote*.036, 0, 0], .014, mat, 12)
    def fils(s, z, y, r0, r1, xe, n=36, e=.0016, mat='satin', x=0.0, croise=.5):
        """Rayons en fil d'acier, croisés."""
        for i in range(n): c = 1 if i % 2 else -1; q = 1 if (i//2) % 2 else -1; a = 2*np.pi*i/n; b = a+q*croise; s.tube([(x+c*xe, y+r0*np.cos(b), z+r0*np.sin(b)), (x+c*xe*.12, y+r1*np.cos(a), z+r1*np.sin(a))], e, mat, 3)
    def sur_roue(s, i, tourne=1):
        """À utiliser avec « with » : ce qui est posé appartient à la roue i (1 avant, 3 arrière)."""
        E = s
        class C:
            def __enter__(c): c.a = (E.roue, E.tourne); E.roue, E.tourne = i, tourne
            def __exit__(c, *a): E.roue, E.tourne = c.a
        return C()
    def dans(s, piece):
        E = s
        class C:
            def __enter__(c): c.a = E.pc; E.pc = piece
            def __exit__(c, *a): E.pc = c.a
        return C()
    def feu_rond(s, c, r, prof, sens=1, feu='croisement', mat='led', verre='verre_clair', boitier='laque', anneau='satin', jour=True, option=0, incl=0.0):
        """Phare rond : cuvelage, réflecteur, projecteur, anneau de jour, glace bombée. c : centre de la glace."""
        c = np.asarray(c, float); d = np.array([0, np.sin(np.radians(incl)), np.cos(np.radians(incl))*sens]); A = lambda t: c+d*t
        s.tour([(0, r*.30), (-.0, r*.30), (.006, r*.55), (.018, r*.84), (.035, r*.97), (prof, r), (prof+.006, r*1.0), (prof+.009, r*.965), (prof+.004, r*.93)], A(-prof), A(0), boitier, 32); s.tour([(0, r*.99), (.010, r*1.02), (.012, r*.985), (.007, r*.93)], A(-.006), A(0), anneau, 32); s.tour([(0, 0), (.0, r*.45), (.012, r*.80), (.030, r*.93)], A(-.034), A(0), 'optique_noire' if jour else 'optique', 28, inverse=False)
        s.tour([(0, r*.42), (.016, r*.42), (.018, r*.36)], A(-.030), A(0), 'alu', 20); s.tour([(0, r*.34), (.008, r*.26), (.012, r*.12), (.013, 0)], A(-.018), A(0), mat, 18, feu=feu)
        if jour: a = np.linspace(0, 2*np.pi, 33)[:-1]; B = repere(A(0), A(1)); s.tube(A(-.010)+np.stack([0*a, r*.78*np.cos(a), r*.78*np.sin(a)], 1) @ B.T, .0052, 'led', 6, ferme=True, feu='jour')
        s.tour([(0, r*.93), (.006, r*.80), (.011, r*.5), (.013, r*.2), (.0134, 0)], A(-.001), A(1), verre, 26, verre=True, option=option)
    def feu_plat(s, c, t, feu, mat, boitier='laque', sens=1, r=.006, rot=(), **k):
        """Petit feu : boîtier et cabochon lumineux."""
        c = np.asarray(c, float); s.boite(c-[0, 0, sens*t[2]*.35], (t[0]+.008, t[1]+.008, t[2]), boitier, r, rot, **{q: v for q, v in k.items() if q != 'option'}); s.boite(c, t, mat, r, rot, feu=feu, **k)
    def immat(s, c, sens=-1, l=.21, h=.13, incl=0.0): s.V.plaque(c, sens, incl, l, h, piece=s.pc)
    def roues(s, Z, voie, R, W, style, Rj=.6, jumelees=()):
        """Essieux d'un véhicule à quatre roues ou plus : Z d'avant en arrière ; jumelees : essieux à pneus doubles."""
        V = s.V; V.style, V.R, V.W, V.Rj, V.mat_etrier = style, R, W, R*Rj, 'acier'; V.rp = [(x, R, z) for z in Z for x in (voie, -voie)]; V.meta.update(rayonRoue=R, empattement=round(Z[0]-Z[-1], 3), voie=round(2*voie, 3), roues=[[round(c, 3) for c in r] for r in V.rp])
        for z in jumelees:
            for q in (1, -1): P, F = revolution([(-.5*W, R*.62), (-.52*W, R*.80), (-.44*W, R-.01), (.44*W, R-.01), (.52*W, R*.80), (.5*W, R*.62)], 26); s.pose(P+[q*(voie-W*1.14), R, z], F, 'pneu', angle=50)
    def cuves(s, Z, voie, R, W, ep=.03, x1=None):
        """Passages de roue."""
        for z in Z:
            for q in (1, -1): a = np.linspace(-.05, np.pi+.05, 17); b = voie+W*.62 if x1 is None else x1; P = np.array([[q*x, R+(R+.075)*np.sin(t), z+(R+.075)*np.cos(t)] for t in a for x in (voie-W*1.75, b)]); F = np.array([w for i in range(16) for w in ((i*2, i*2+1, i*2+3), (i*2, i*2+3, i*2+2))]); s.pose(P, F, 'dessous', angle=60)
    def siege(s, x, y, z, k=1.0, mat='tissu', face=1, couleur=None): s.boite((x, y+.06, z), (.46*k, .13, .46), mat, .045, n=2, couleur=couleur); s.boite((x, y+.42, z-face*.23), (.46*k, .66, .10), mat, .04, (('x', 8*face),), 2, couleur=couleur)
    def barre_volant(s, c, incl=24, r=.225, piece='volant'):
        """Grand volant de camion ou de bus."""
        c = np.asarray(c, float); a = np.radians(90-incl); n = np.array([0, np.sin(np.radians(incl+0)), -np.cos(np.radians(incl))]) if incl < 45 else np.array([0, np.sin(np.radians(incl)), -np.cos(np.radians(incl))]); B = repere((0, 0, 0), n); t = np.linspace(0, 2*np.pi, 29)[:-1]
        with s.dans(piece): s.tube(c+np.stack([0*t, r*np.cos(t), r*np.sin(t)], 1) @ B.T, .015, 'plastique', 8, ferme=True); [s.tube([c-n*.03, c+(B @ np.array([0, r*np.cos(q), r*np.sin(q)]))], .011, 'plastique', 6) for q in (.0, 2.2, 4.1)]; s.cyl(c-n*.05, c+n*.004, .055, 'plastique', 14)
        s.V.articule('volant', c, n, 1.0); return [(c+[r*.93, 0, 0]).round(3).tolist(), (c-[r*.93, 0, 0]).round(3).tolist()]
    # ---- fiche
    def fiche(s, conducteur, passager=None, **k):
        m = s.V.meta; m['conducteur'] = conducteur; m.update(k)
        if passager: m['passager'] = dict(bassin=passager); m['places'] = {'avd': passager}
def apercu(nom, V, vues='avant|arriere|profil|pres', teinte=(.36, .009, .012), metal=0, W=800, H=500, ao=6, sortie=None):
    import studio as S
    o, v = ensemble(V); L = o['P'][:, 2].max()-o['P'][:, 2].min(); Q = S.vues(L, o['P'][:, 1].max()); st = S.Studio(o, v, teinte=teinte, metal=metal); S.planche(st, [Q[q] if q in Q else eval(q) for q in vues.split('|')], sortie or f'/tmp/eqv/{nom}.jpg', W=W, H=H, ss=1, ao=ao); print(nom, len(o['F']), 'triangles, vitres', len(v['F']))
