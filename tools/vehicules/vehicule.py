"""Un véhicule en cours de fabrication : pièces, roues, plaques, habitacle, puis occlusion et écriture du .glb intermédiaire (complété par compresse.mjs)."""
import json, os
import numpy as np
from maillage import *
from pieces import *
from roues import roue, etrier
import habitacle as HB
from glb import ecrire
TMP = '/home/claude/raw/eq_vehicules/atelier/'
class Porte:
    """Ancienne écriture (V.porte('avg').o) : renvoie aux pièces."""
    def __init__(s, V, k): s.V, s.k = V, k; s._p = None
    o = property(lambda s: s.V.piece('porte_'+s.k)); v = property(lambda s: s.V.piece('porte_'+s.k, True))
    @property
    def pivot(s): return s._p
    @pivot.setter
    def pivot(s, p): s._p = p; g = s.k.endswith('g'); s.V.articule('porte_'+s.k, p, (0, 1, 0), -1.15 if g else 1.15)
def M4(x=0, y=0, z=0, ry=0, rx=0):
    a, b = np.radians(ry), np.radians(rx); Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]); M = np.eye(4); M[:3, :3] = Rx @ Ry; M[:3, 3] = (x, y, z); return M
def retroviseur(cote, taille=(.20, .125, .105), bas='laque', haut='peinture', incl=0.0):
    """Rétroviseur extérieur, point d'attache à l'origine, à gauche (cote=1) ou à droite (-1)."""
    L = Lot(); w, h, d = taille; P, F = boite(.055 + w/2, .045, .015, w, h, d, .036, 4, 4); t = (P[:, 0]-.055)/w; Q = P.copy(); k = 1 - .30*np.clip(t, 0, 1)**2.2; Q[:, 1] = .045 + (P[:, 1]-.045)*k + .012*t; av = np.clip((P[:, 2]-.015)/(d/2), -1, 1); Q[:, 2] = np.where(av > 0, P[:, 2]*(1-.35*np.clip(t, 0, 1)**2) - .02*t, P[:, 2]) - .018*t
    m = np.where(Q[F].mean(1)[:, 1] < .045 - .16*h, bas, haut); L.ajoute(Q, F, m, angle=60)
    P, F = boite(.055 + w/2, .045, .015-d/2, w*.90, h*.86, .008, .0035, 2, 3); t = (P[:, 0]-.055)/w; Q = P.copy(); Q[:, 1] = .045 + (P[:, 1]-.045)*(1-.30*np.clip(t, 0, 1)**2.2) + .012*t; Q[:, 2] -= .018*t + .001; L.ajoute(Q, F, 'noir', angle=60); R = Q.copy(); c = R.mean(0); R[:, :2] = c[:2] + (R[:, :2]-c[:2])*.93; R[:, 2] -= .0022; L.ajoute(R, F, 'miroir', angle=60)
    P, F = boite(.036, -.002, .012, .13, .030, .075, .013, 3, 2); P[:, 1] += (P[:, 0])*.30; L.ajoute(P, F, bas, angle=60)
    P, F = tube([(.055+w*.45, .038, .015+d*.445), (.055+w*.72, .042, .015+d*.36), (.055+w*.93, .046, .015+d*.13)], .0042, 6); L.ajoute(P, F, 'orange', 'clign_g' if cote > 0 else 'clign_d')
    if cote > 0: return L
    d_ = L.fond(); O = Lot(); O.verse(d_, np.diag([-1., 1, 1, 1])); return O
class Vehicule:
    """pieces : { nom: (opaque, vitres) } ; noms dans PIECES. Articulations : meta['pieces'][nom] = { pivot, axe, angle } (rotation d'ouverture, en radians)."""
    def __init__(s, nom): s.nom = nom; s.lots = {}; s.options = Lot(); s.volant = None; s.meta = dict(nom=nom, pieces={}); s.nr = 4; s.style = None; s._portes = {}; s.interieur = s.interieur2 = None; s.interieur_p = {}
    def piece(s, nom, verre=False):
        if nom not in s.lots: PIECES.index(nom); s.lots[nom] = (Lot(), Lot())
        return s.lots[nom][1 if verre else 0]
    caisse = property(lambda s: s.piece('caisse')); vitres = property(lambda s: s.piece('caisse', True)); portes = property(lambda s: s._portes)
    def porte(s, k): return s._portes.setdefault(k, Porte(s, k))
    def articule(s, nom, pivot, axe, angle): s.meta['pieces'][nom] = dict(pivot=[round(float(v), 3) for v in pivot], axe=[round(float(v), 3) for v in axe], angle=round(float(angle), 3))
    def roues_en(s, voie, av, ar, R, Rj, W, style, voie_ar=None, trous=5, **k):
        va = voie_ar or voie; s.rp = [(voie, R, av), (-voie, R, av), (va, R, ar), (-va, R, ar)]; s.R, s.Rj, s.W, s.style = R, Rj, W, style; s.meta.update(rayonRoue=R, empattement=round(av-ar, 3), voie=round(2*voie, 3), roues=[[round(c, 3) for c in r] for r in s.rp]); s.mat_etrier = k.get('etrier', 'acier')
    def plaque(s, c, sens, incl=0.0, l=.52, h=.11, cale=None, piece='caisse'):
        """Plaque française ; le jeu y dessine l'immatriculation (uv locales de la plaque, feu « plaque_n »)."""
        c = np.array(c, float); ep = .012
        if cale is not None:  # pose la plaque juste devant la tôle, avec un support assez épais
            gx, gy = np.meshgrid(np.linspace(-l/2-.005, l/2+.005, 15), np.linspace(-h/2-.005, h/2+.005, 5)); o = np.stack([c[0]+gx.ravel(), c[1]+gy.ravel(), np.full(gx.size, c[2]+sens*.5)], 1); r = cale.sc.run(o.astype('f4'), np.tile([0., 0, -sens], (len(o), 1)).astype('f4'), query='DISTANCE'); r = r[r < .8]
            if len(r): d0 = .5-r.min(); ep = float(np.clip(np.percentile(r, 80)-r.min(), .012, .09)); c[2] += sens*(d0+.004); incl = 0.0
        P, F = boite(0, 0, .006-ep/2, l+.014, h+.014, ep, .005, 2, 1); Q, G, uv = HB.quad((0, 0, .0072), (l/2, 0, 0), (0, h/2, 0), (0, 0, 1, 1)); 
        for p, f, m, fe, u in ((P, F, 'plastique', 'rien', None), (Q, G, 'plaque', 'plaque_n', uv)): p = tourne(p, 'x', incl*1.0); p = p if sens > 0 else p*np.array([-1, 1, -1]); s.piece(piece).ajoute(p + np.asarray(c), f, m, fe, uv=u)
        s.meta.setdefault('plaques', []).append([round(float(v), 3) for v in c] + [sens])
    def soubassement(s, a, b, w):
        """Fond plat sombre et échappement entre a (avant) et b (arrière)."""
        P, F = boite(0, (a[1]+b[1])/2, (a[2]+b[2])/2, 2*w, .035, abs(a[2]-b[2]), .012, 1, 3); s.caisse.ajoute(P, F, 'dessous')
        e = [r[2] for r in s.rp]; P, F = boite(0, (a[1]+b[1])/2, (max(e)+min(e))/2, 2*(abs(s.rp[0][0])-.02), .04, max(e)-min(e)-2*s.R-.16, .015, 1, 2); s.caisse.ajoute(P, F, 'dessous')
    def termine(s, H, R_tole, passages=True):
        """Habitacle, volant, conducteur, passages de roue. H : cotes de l'habitacle (voir habitacle.py)."""
        s.H = H; R = Rayons(*R_tole)
        if passages: s.caisse.verse(HB.passages(s.rp, s.R, s.W, 3, x_int=abs(s.rp[0][0])-s.W*.5-.12))
        z = getattr(s, 'portes_z', None); H['portes_z'] = {'porte_av': z} if isinstance(z, tuple) else z; s.interieur = HB.habitacle(H, R, 3); s.interieur2 = HB.habitacle(dict(H, portes_z=None), R, 1)
        for k, L in (H.get('_panneaux') or {}).items(): (s.piece(k) if passages else s.interieur_p.setdefault(k, Lot())).verse(L)
        xc = H['xc']; yv, zv = H['volant']; e = H.get('ech_volant', 1.0); s.M_volant = M4(xc, yv, zv) @ M4(rx=H.get('incl_volant', 24)) @ M4(ry=180) @ np.diag([e, e, e, 1.]); s.volant = HB.volant(3, H.get('sport', True))
        hx, hy, hz = H['hanche']; c = s.M_volant; main = lambda a: (c @ np.array([.181*np.sin(np.radians(a)), .181*np.cos(np.radians(a)), 0, 1]))[:3]; ax = c[:3, 2]/np.linalg.norm(c[:3, 2]); s.articule('volant', (xc, yv, zv), ax, 1.0)
        s.meta['conducteur'] = dict(bassin=[hx, hy+.02, hz], dossier=H.get('dossier', 22), mains=[main(-65).round(3).tolist(), main(65).round(3).tolist()], volant=[xc, yv, zv], incl_volant=H.get('incl_volant', 24), pieds=[[hx+.09, H['sol']+.10, H['zp']+.10], [hx-.07, H['sol']+.10, H['zp']+.12]], yeux=[hx, hy+.70, hz-.02]); pl = s.meta['places'] = {}
        if not H.get('mono'): s.meta['passager'] = dict(bassin=[-hx, hy+.02, hz]); pl['avd'] = [-hx, hy+.02, hz]
        if H.get('banquette'): zb, y = H['banquette']; pl['arg'] = [H['demi']*.55, y+.03, zb+.10]; pl['ard'] = [-H['demi']*.55, y+.03, zb+.10]
    def echelle_finale(s, e):
        """Met tout le véhicule à l'échelle (dimensions réelles), attaches et places comprises."""
        for L in [q for p in s.lots.values() for q in p] + [s.options] + [q for q in (s.interieur, s.interieur2) if q] + list(s.interieur_p.values()): L.P = [p*e for p in L.P]
        s.rp = [(x*e, y*e, z*e) for x, y, z in s.rp]; s.R *= e; s.Rj *= e; s.W *= e
        if s.volant: s.M_volant = np.diag([e, e, e, 1.0]) @ s.M_volant
        def f(v): return [f(q) for q in v] if isinstance(v, (list, tuple)) else round(float(v)*e, 4)
        m = s.meta; m.update(rayonRoue=round(s.R, 4), empattement=round(float(m['empattement'])*e, 3), voie=round(float(m['voie'])*e, 3), roues=[[round(float(c), 3) for c in r] for r in s.rp])
        for k in ('toit', 'capot'):
            if k in m: m[k] = f(m[k])
        for k in ('conducteur', 'passager', 'places'):
            if k in m: m[k] = {a: (f(b) if isinstance(b, (list, tuple)) else b) for a, b in m[k].items()}
        for a in m['pieces'].values(): a['pivot'] = f(a['pivot'])
    # ---- finition
    def ecrit(s, hero=True, cibles=(13000, 900, 2900, 620), cible_h=(58000, 2800), cible_int=1500, opts=None, tourne=True, n_ao=30):
        """Écrit l'atelier/<nom>.glb. cibles : triangles de L0 (opaque, vitres), L1, L2 ; cible_h : modèle détaillé (opaque, vitres). Les roues de près viennent de la bibliothèque commune (roues.py)."""
        os.makedirs(TMP, exist_ok=True); O = []; e = getattr(s, 'ech_roue', 1.0)
        if tourne:  # remet à l'endroit les faces des modèles repris à d'autres (les nôtres le sont déjà)
            t = Lot(); [t.verse(o) for o, _ in s.lots.values()]; s.interieur and t.verse(s.interieur); f = t.fond(); R0 = Rayons(f['P'], f['F'])
            for L, _ in s.lots.values():
                if L.n: d = oriente(L.fond(), R0); L.P, L.N, L.F, L.T, L.B, L.C, L.U = [d['P']], [d['N']], [d['F']], [d['T']], [d['B']], [d['C']], [d['U']]
        W = {}
        def placees(d):
            L = Lot()
            if not s.style: return L
            if d not in W: W[d] = roue(s.style, s.R/e, s.Rj/e, s.W/e, d).fond(); W[d]['P'] = W[d]['P']*e
            for i, (x, y, z) in enumerate(s.rp): L.verse(W[d], M4(x, y, z, 0 if x > 0 else 180), roue=i+1)
            return L
        ext = Lot(); [ext.verse(o, piece=n) for n, (o, _) in s.lots.items()]; ext.verse(s.options); vit = Lot(); [vit.verse(v, piece=n) for n, (_, v) in s.lots.items()]; tout = Lot(); tout.verse(ext)
        if s.interieur: tout.verse(s.interieur)
        for n, o in s.interieur_p.items(): tout.verse(o, piece=n)
        if s.volant: tout.verse(s.volant, s.M_volant, piece='volant')
        scene = Lot(); scene.verse(tout); scene.verse(placees(1)); f = scene.fond(); R = Rayons(f['P'], f['F']); hors = np.isin(f['C'][:, 4], [PIECES.index('capot'), PIECES.index('coffre')])[f['F'][:, 0]]; ouvert = Rayons(f['P'], f['F'][~hors]) if hors.any() else R; nint = sum(L.n for L in ([s.interieur] if s.interieur else [])); n0 = ext.n
        def ao(d, n=n_ao, dmax=1.5, g=.85, R=R, dedans=None):
            d = dict(d); d['B'] = d['B'].copy(); o = occlusion(d['P'], d['N'], R, n, dmax); lisse_ = np.flatnonzero((d['T'][:, 3] > .78) | (d['B'][:, 1] > .5)); o[lisse_] = np.maximum(o[lisse_], occlusion(d['P'][lisse_], d['N'][lisse_], R, n, dmax, eps=.046))  # tôle et métal : départ des rayons au-delà des baguettes
            if dedans is not None and ouvert is not R: a, b = dedans; o[a:b] = occlusion(d['P'][a:b], d['N'][a:b], ouvert, n, dmax)  # sous le capot et dans le coffre : on calcule la lumière panneaux ouverts
            d['B'][:, 3] = np.maximum(np.clip(o, 0, 1)**g, .05); return d
        if hero: O.append(objet('H', ao(tout.fond(), dedans=(n0, n0+nint)))); vit.n and O.append(objet('H_v', vit))
        # flotte : L0 = extérieur vu du dehors + habitacle simplifié ; L1 et L2 = extérieur, vitres opaques, roues comprises
        d = ext.fond(); v = visibles(d['P'], d['F'], Rayons(d['P'], d['F']) if not vit.n else R, 90, deux=True); v = dilate(d['P'], d['F'], v, 2); d['F'] = d['F'][v]; d0 = ao(d); O.append(objet('S0', d0)); int2 = s.interieur2 or s.interieur
        if int2: c = Lot(); c.verse(int2); s.volant and c.verse(HB.volant(1), s.M_volant, piece='volant'); O.append(objet('S0_int', ao(c.fond(), 20, g=.62, R=ouvert)))
        g = vit.fond(); len(g['F']) and O.append(objet('S0_v', g)); op = dict(g); op['T'] = g['T'].copy(); op['B'] = g['B'].copy(); sombre = op['T'][:, 3] > .3; op['T'][:, 3] = 0; op['B'][:, 2] = 1; op['B'][:, 0] = .08; clair = ~sombre; op['T'][clair, :3] = .30; op['B'][clair, 1] = .3; op['C'] = g['C'].copy(); op['C'][:, 3] = np.where(op['C'][:, 3] > 0, op['C'][:, 3]+64, 0); op['U'] = g['U']*0
        q = Lot(); q.verse(d0); len(g['F']) and q.verse(op); q = q.fond(); R2 = Rayons(q['P'], q['F']); v = visibles(q['P'], q['F'], R2, 90, haut=-.12, deux=True); v = dilate(q['P'], q['F'], v, 1); q['F'] = q['F'][v]; O.append(objet('S1', q))
        for k in (1, 0): s.style and O.append(objet(f'R{k}', placees(k)))
        lo = scene.fond()['P']; x = np.concatenate([lo, vit.fond()['P']]) if vit.n else lo; mi, ma = x.min(0), x.max(0); re = np.concatenate([o.fond()['P'] for n, (o, _) in s.lots.items() if o.n and not n.startswith('retro')]); s.meta.update(longueur=round(ma[2]-mi[2], 3), largeur=round(2*np.abs(re[:, 0]).max(), 3), largeurRetros=round(ma[0]-mi[0], 3), hauteur=round(ma[1], 3), M_volant=np.round(s.M_volant, 4).tolist() if s.volant else None, cibles=list(cibles)+list(cible_h)+[cible_int], style=s.style, rouesW=round(s.W, 3) if s.style else 0, **(opts or {}))
        ecrire(TMP + s.nom + '.glb', O, extras=s.meta); print(s.nom, {o['nom']: len(o['F']) for o in O}, 'L×l×h', s.meta['longueur'], s.meta['largeur'], s.meta['hauteur']); return O
def _ao_roue(d): d = dict(d); d['B'] = d['B'].copy(); R = Rayons(d['P'], d['F']); d['B'][:, 3] = np.clip(occlusion(d['P']+[0, 1, 0], d['N'], Rayons(d['P']+[0, 1, 0], d['F']), 40, .25, sol=1.0), .12, 1); return d
def ensemble(s, portes=True, interieur=True, roues=True):
    """Tout le véhicule du joueur en deux lots, opaque et vitres (aperçu)."""
    L, V = Lot(), Lot()
    for n, (o, v) in s.lots.items(): L.verse(o, piece=n); V.verse(v, piece=n)
    if interieur and s.interieur: L.verse(s.interieur)
    if interieur:
        for n, o in s.interieur_p.items(): L.verse(o, piece=n)
    if s.volant: L.verse(s.volant, s.M_volant, piece='volant')
    if s.style and roues:
        r, e = roue(s.style, s.R, s.Rj, s.W, 3), etrier(s.R, s.Rj, s.W, 3, mat=s.mat_etrier)
        for x, y, z in s.rp: L.verse(r, M4(x, y, z, 0 if x > 0 else 180)); L.verse(e, M4(x, y, z) if x > 0 else M4(x, y, z) @ np.diag([-1., 1, 1, 1]))
    return L.fond(), V.fond()
