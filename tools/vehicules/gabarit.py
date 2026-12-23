"""Gabarit : une voiture en une trentaine de nombres (longueur, largeur, hauteur, empattement, lignes de profil), traduits en surfaces pour carrosserie.Caisse."""
import numpy as np
from carrosserie import *
SEC_AV = [(.15, -.054), (.25, -.018), (.45, -.004), (.60, 0), (.76, -.003), (.86, -.026), (.95, -.080)]
SEC_PO = [(.15, -.056), (.20, -.032), (.28, -.020), (.46, -.014), (.60, -.006), (.77, 0), (.87, -.012), (.96, -.052)]
SEC_AR = [(.15, -.058), (.28, -.019), (.50, -.006), (.70, 0), (.84, -.003), (.94, -.022), (1.04, -.076)]
def gabarit(L, l, emp, paf, R, larg=.225, voie=None, yb=.95, ka=1.0, demi=None, plan=None, nez=None, poupe=None, fuite_av=None, fuite_ar=None, profil=None, bombe=None, dessous=.155,
            pb=(1.02, .955, .25, 1.40), lu=(-2.02, .97, -1.78, 1.33), toit=None, bombe_toit=.075, epaule=.10, vitre=(.30, .32), g_pb=.28, g_lu=.16, courbe_pb=.02, sections=None, jeu=.044, dx_roue=.0, aile=None, xa=.72, la=.15, **o):
    """L, l : longueur et largeur ; emp : empattement ; paf : porte-à-faux avant ; R : rayon de roue ; yb : hauteur de ceinture ; pb et lu : (z bas, y bas, z haut, y haut) ; vitre : (fruit, galbe) des glaces latérales ; epaule : retrait de la glace à la ceinture."""
    zf, zr = L/2, -L/2; av, ar = zf-paf, zf-paf-emp; d = demi or l/2; voie = voie or d-larg/2-.012-dx_roue; C = Caisse(R=R, Ra=R+jeu, av=av, ar=ar, voie=voie, larg=larg); ky = yb/.95; C.zf, C.zr, C.d = zf, zr, d
    PL = Courbe([(a*1.0, d*b) for a, b in (plan or [(zf, .915), (zf-.38, .972), (av, .996), (av-.75, .985), (ar+.85, .990), (ar, 1.004), (zr+.35, .985), (zr, .955)])], .12); se = sections or (SEC_AV, SEC_PO, SEC_AR); e = lambda q, k=1.0: [(y*(1+(k-1)*pas((y-.2)/.5)), dx) for y, dx in q]
    S = Nappe([(zf, e(se[0], ky)), (av, e(se[0], ky)), (av-.62, e(se[1], ky)), (ar+.92, e(se[1], ky)), (ar, e(se[2], ky)), (zr, e(se[2], ky))], .020, .10); C.W = lambda y, z: S(y, z)+PL(z); C.PL = PL
    pr = Courbe(profil or [(zf, .72), (zf-.20, .80), (zf-.55, .872), (zf-.95, .932), (zf-1.25, .966), (0, .955), (-1, .985), (-1.6, 1.02), (zr, .98)], .045); bo = Courbe(bombe or [(zf, .10), (zf-.55, .085), (zf-.95, .085), (zf-1.3, .075), (0, .03), (-1.5, .04), (zr, .05)], .10)
    ai = Courbe(aile, .12) if aile else None; C.T = (lambda x, z: pr(z)-bo(z)*(x/.85)**2.6) if ai is None else (lambda x, z: pr(z)-bo(z)*(x/.85)**2.6+ai(z)*np.exp(-((x-xa)/la)**2)); C.pr = pr
    ne = Courbe(nez or [(.15, -.11), (.27, -.035), (.42, -.008), (.56, -.010), (.66, -.025), (.78, -.065), (.90, -.16)], .028); fa = Courbe([(x*d/.9, -v) for x, v in (fuite_av or [(0, 0), (.4, .025), (.65, .10), (.85, .235), (.95, .33)])], .05); C.Zf = lambda x, y: zf+ne(y)+fa(np.abs(x))
    po = Courbe(poupe or [(.15, -.12), (.30, -.025), (.45, 0), (.58, -.008), (.66, -.05), (.85, -.065), (.98, -.10), (1.10, -.18)], .025); fr = Courbe([(x*d/.9, v) for x, v in (fuite_ar or [(0, 0), (.4, .015), (.65, .07), (.85, .17), (.95, .24)])], .05); C.Zr = lambda x, y: zr-po(y)+fr(np.abs(x))
    C.B = Courbe([(zf-.05, dessous+.045), (zf-.45, dessous+.010), (av-.3, dessous), (ar+.3, dessous), (zr+.45, dessous+.030), (zr+.05, dessous+.095)], .08); C.k_ep = .055; C.k_av = lambda y: .13; C.k_ar = lambda y: .13; C.k_bas = .04
    zb, y0, zh, y1 = pb; C.zpb = Courbe([(y0-.3, zb+.3*(zb-zh)/(y1-y0)*1.0), (y0, zb), ((y0+y1)/2, (zb+zh)/2+courbe_pb), (y1, zh), (y1+.3, zh-.3*(zb-zh)/(y1-y0))], .04); C.n_pb = np.sin(np.arctan2(y1-y0, zb-zh)); C.g_pb = g_pb
    zb, y0, zh, y1 = lu; C.zlu = Courbe([(y0-.3, zb+.3*(zb-zh)/(y1-y0)), (y0, zb), (y1, zh), (y1+.3, zh-.3*(zb-zh)/(y1-y0))], .04); C.n_lu = np.sin(np.arctan2(y1-y0, zh-zb)); C.g_lu = g_lu
    fr_, ga = vitre; C.xg = lambda y, z: PL(z)-epaule-fr_*(y-yb)-ga*np.maximum(y-yb, 0)**2; C.Wg = C.xg; to = Courbe(toit, .10); C.to = to; C.Rf = lambda x, z: to(z)-bombe_toit*(x/.65)**2.4; C.bas_cab = yb-.33
    for k, v in o.items(): setattr(C, k, v)
    return C
# ---- contours déduits du volume : vitrages qui suivent montants, ceinture et pavillon
def z_montant(C, y): y = np.atleast_1d(np.asarray(y, float)); z = C.zpb(y); w = C.Wg(y, z); return C.zpb(y)-C.g_pb*w*w
def pb_auto(C, y0, y1, m=.072, r=.05):
    """Demi-contour (x, y) du pare-brise entre les hauteurs y0 et y1 ; m : largeur du montant vu de face."""
    y = np.linspace(y0+.035, y1-.045, 5); x = C.Wg(y, C.zpb(y))-m; return [(x[0]-.02, y0)]+list(zip(x, y))+[(x[-1]-.075, y1)]
def lu_auto(C, y0, y1, m=.11): y = np.linspace(y0+.03, y1-.03, 5); x = C.Wg(y, C.zlu(y))-m; return [(x[0]-.02, y0)]+list(zip(x, y))+[(x[-1]-.05, y1)]
def dlo_auto(C, cein, zb, zh, ofs=.10, dy=.088, coin=None, zmax=None):
    """Contour (z, y) des glaces latérales. cein : ceinture (fonction de z) ; zb, zh : bout arrière en bas et en haut ; ofs : largeur du montant avant ; dy : distance au sommet du pavillon ; coin : points à ajouter entre zb et zh."""
    haut = lambda z: float(C.to(np.array([z]))[0])-dy; Y = np.linspace(.6, 2.6, 400); A = z_montant(C, Y)-ofs; i0 = next(i for i in range(len(Y)) if Y[i] >= float(cein(np.array([A[i]]))[0])); i1 = next(i for i in range(i0, len(Y)) if Y[i] >= haut(A[i])); za = A[i0] if zmax is None else min(A[i0], zmax)
    b = [(z, float(cein(np.array([z]))[0])) for z in np.linspace(za, zb, 6)]; h = [(z, haut(z)) for z in np.linspace(zh, A[i1], 7)]; return b+list(coin or [])+h
def lunules(u, y, a, b, n=20, k=1.0):
    """Ovale (abscisse, hauteur) : optiques rondes. k < 1 : plus carré."""
    t = 2*np.pi*np.arange(n)/n; e = lambda v: np.sign(v)*np.abs(v)**k; return np.stack([u+a*e(np.cos(t)), y+b*e(np.sin(t))], 1)
def ligne(*p, l=.06): return Courbe(p, l)
