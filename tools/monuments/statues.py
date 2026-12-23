"""Statues modelées pour le jeu : volumes implicites (distance signée) fondus entre eux, drapés compris, puis maillés et allégés.
Hauteur 1, pieds à y = 0, visage vers +z. statue('vierge') -> Soupe (en cache dans raw/eq_monuments/modeles/st_<nom>_<triangles>.bin).
python3 statues.py nom… : refait et montre (/tmp/v/statues.jpg)"""
import os, sys, subprocess, numpy as np
from soupe import *
DOS = '/home/claude/raw/eq_monuments/modeles/'; ICI_ = os.path.dirname(os.path.abspath(__file__))
V = lambda *a: np.array(a, float)


class Champ:
    """grille de calcul"""
    def __init__(c, lo, hi, pas=.0075):
        c.lo, c.pas = V(*lo), pas; n = np.ceil((V(*hi) - c.lo) / pas).astype(int) + 1; g = [c.lo[i] + pas * np.arange(n[i]) for i in range(3)]
        c.x, c.y, c.z = (a.astype(np.float32) for a in np.meshgrid(*g, indexing='ij')); c.d = np.full(c.x.shape, 9., np.float32)

    def p(c, o=(0, 0, 0)): return c.x - o[0], c.y - o[1], c.z - o[2]

    def capsule(c, a, b, ra, rb=None):
        rb = ra if rb is None else rb; a, b = V(*a), V(*b); d = b - a; l = d @ d; x, y, z = c.p(a); t = np.clip((x * d[0] + y * d[1] + z * d[2]) / max(l, 1e-12), 0, 1)
        return np.sqrt((x - t * d[0]) ** 2 + (y - t * d[1]) ** 2 + (z - t * d[2]) ** 2) - (ra + (rb - ra) * t)

    def ellipsoide(c, o, r, rot=None):
        x, y, z = c.p(o)
        if rot is not None: R = np.asarray(rot); x, y, z = (R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3))
        k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + 1e-6; return k0 * (k0 - 1) / k1

    def boite(c, o, r, rot=None, e=0.):
        x, y, z = c.p(o)
        if rot is not None: R = np.asarray(rot); x, y, z = (R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3))
        q = [np.abs(v) - s + e for v, s in zip((x, y, z), r)]; return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum.reduce(q), 0) - e

    def tore(c, o, R, r):
        x, y, z = c.p(o); return np.sqrt((np.sqrt(x * x + z * z) - R) ** 2 + y * y) - r

    def drape(c, profil, plis=14, amp=.012, phase=0., torsion=.0, dz=0., ouvert=None, ep=.014, y0=None, y1=None, cx=0., irr=1.):
        """étoffe de révolution elliptique ; profil [(y, rx, rz, dz)…] ; ouvert = demi-angle libre devant (rad) -> simple épaisseur"""
        P = np.array(profil, float); y = c.y; ax = np.interp(y, P[:, 0], P[:, 1]); az = np.interp(y, P[:, 0], P[:, 2]); oz = np.interp(y, P[:, 0], P[:, 3]) if P.shape[1] > 3 else 0.
        x, z = c.x - cx, c.z - oz - dz; t = np.arctan2(x / ax, z / az); r = np.sqrt((x / ax) ** 2 + (z / az) ** 2); bas = np.clip((P[-1, 0] - y) / (P[-1, 0] - P[0, 0]), 0, 1)
        u = plis * (t + torsion * (y - P[0, 0])) + phase + irr * (1.1 * np.sin(2 * t + 1.3 + phase) + .7 * np.sin(3 * t + 9 * y + phase)); f = 1 - np.abs(np.sin(u / 2)) ; f = f ** 1.4 + .35 * (1 - np.abs(np.sin(u * .93 + 1.7 + 6 * y)))
        d = (r - 1) * np.minimum(ax, az) + amp * (.25 + .9 * bas) * (f * 1.7 - .55); lo, hi = P[0, 0] if y0 is None else y0, P[-1, 0] if y1 is None else y1
        if ouvert is not None: d = np.maximum(np.abs(d) - ep / 2, (ouvert - np.abs(t)) * np.minimum(ax, az))
        return np.maximum(np.maximum(d, lo - y), y - hi)

    def aile(c, base, s, h=.34, l=.15, ouvre=.6, monte=.0, ep=.012):
        """aile : s = -1 ou 1 (côté) ; base = attache dans le dos ; ouvre : 0 repliée derrière, 1 déployée de côté"""
        a = np.pi * (.5 - .42 * ouvre); ux, uz = s * np.cos(a) * 1., -np.sin(a); x, y, z = c.p(base); u = x * ux + z * uz; w = -x * uz * s + z * ux * s; v = y - monte * u
        q = u / l; haut = .30 * h * np.sqrt(np.clip(1 - (q - .45) ** 2 / .62, 0, 1)) + .04 * h; bas = -h * (.95 - .75 * np.clip(1 - q, 0, 1) ** 1.6); plume = .012 * np.abs(np.sin(q * 11 + v * 6 / h)); d = np.maximum.reduce([-u, u - l, v - haut, bas + plume - v]); rel = .004 * np.sin(q * 22 + 4 * v / h)
        return np.maximum(d * .8, np.abs(w + .10 * u * q) - ep * (1.15 - .7 * q) - rel)

    def fond(c, d, k=.02):
        """fusion douce"""
        h = np.clip(.5 + .5 * (d - c.d) / k, 0, 1); c.d = d * (1 - h) + c.d * h - k * h * (1 - h); return c

    def ajoute(c, d): c.d = np.minimum(c.d, d); return c
    def creuse(c, d, k=.008): h = np.clip(.5 - .5 * (c.d + d) / k, 0, 1); c.d = c.d * (1 - h) - d * h + k * h * (1 - h); return c

    def maille(c):
        from skimage.measure import marching_cubes
        d = np.pad(c.d, 1, constant_values=1.); v, f, _, _ = marching_cubes(d, 0., spacing=(c.pas,) * 3); v = v + c.lo - c.pas; return v, f


# --- morceaux de corps -------------------------------------------------------
def tete(c, y, r=.05, z=.012, x=0., visage=True, barbe=False, cheveux='voile', incl=0.):
    o = V(x, y, z); c.fond(c.ellipsoide(o, (r * .80, r * 1.12, r * .92)), .012); c.fond(c.capsule(o + (0, -r * 1.7, -.012), o + (0, -r * .6, -.004), r * .52), .012)
    if visage:
        f = o + (0, 0, r * .84); c.fond(c.capsule(f + (0, r * .12, .0), f + (0, -r * .28, r * .17), r * .07, r * .13), .006); c.fond(c.ellipsoide(f + (0, -r * .62, -r * .02), (r * .22, r * .10, r * .12)), .006); c.fond(c.ellipsoide(o + (0, -r * .98, r * .62), (r * .28, r * .22, r * .24)), .012)
        for s in (-1, 1): c.creuse(c.ellipsoide(f + (s * r * .33, r * .10, r * .10), (r * .20, r * .11, r * .13)), .008)
    if barbe: c.fond(c.ellipsoide(o + (0, -r * 1.05, r * .55), (r * .55, r * .75, r * .45)), .015)
    if cheveux == 'courts': c.fond(c.ellipsoide(o + (0, r * .22, -r * .18), (r * .92, r * 1.08, r * .98)), .006)
    if cheveux == 'longs': c.fond(c.ellipsoide(o + (0, r * .2, -r * .22), (r * .95, r * 1.1, r * .95)), .006); c.fond(c.capsule(o + (0, 0, -r * .5), o + (0, -r * 2.3, -r * .7), r * .75, r * .6), .012)
    if cheveux == 'voile':
        v = c.ellipsoide(o + (0, r * .10, -r * .30), (r * 1.18, r * 1.32, r * 1.18)); x_, y_, z_ = c.p(o); v = np.maximum(v, z_ - r * .42 + .0 * y_); c.fond(v, .008)
        w = c.drape([(y - r * 3.0, r * 2.35, r * 1.75, -.018), (y - r * 1.8, r * 1.55, r * 1.35, -.014), (y - r * .4, r * 1.2, r * 1.15, -.012)], 9, .004, ouvert=.85, ep=.018); c.fond(w, .01)


def couronne(c, y, r, z=0., pointes=8):
    c.ajoute(c.tore((0, y, z), r, r * .16)); x, yy, zz = c.p((0, y, z)); c.ajoute(np.maximum(np.abs(np.sqrt(x * x + zz * zz) - r * 1.05) - r * .10, np.abs(yy - r * .22) - r * .25))
    for i in range(pointes): a = 2 * np.pi * i / pointes; p = V(np.sin(a) * r * 1.12, y + r * .5, z + np.cos(a) * r * 1.12); c.ajoute(c.capsule(p, p + V(np.sin(a) * r * .12, r * .42, np.cos(a) * r * .12), r * .13, r * .17))


def main_(c, p, d, s, r=.017, doigts=True):
    """main ouverte au point p, doigts vers d, paume tournée vers l'avant"""
    d = V(*d) / np.linalg.norm(d); p = V(*p); lat = np.cross(d, (0, 0, 1)); lat = lat / (np.linalg.norm(lat) + 1e-9); c.fond(c.capsule(p, p + d * r * 1.7, r * .82, r * .95), .008)
    if doigts:
        for i, e in enumerate((-1.2, -.4, .4, 1.2)): q = p + d * r * 2. + lat * e * r * .62; c.fond(c.capsule(q, q + d * r * (1.9 - .25 * abs(e)) + V(0, 0, r * .3), r * .30, r * .22), .004)
        q = p + d * r * .9 - lat * s * r * .9; c.fond(c.capsule(q, q - lat * s * r * 1.1 + d * r * .8, r * .33, r * .25), .004)


def bras(c, s, epaule, coude, poignet, manche=.034, large=.05, main=None):
    e, k, p = (V(*v) for v in (epaule, coude, poignet)); m = V(s, 1, 1); e, k, p = e * m, k * m, p * m
    c.fond(c.capsule(e, k, manche * 1.15, manche * 1.05), .02); c.fond(c.capsule(k, p, manche * 1.02, large), .015); d = p - k; d /= np.linalg.norm(d); c.creuse(c.capsule(p + d * large * .55, p + d * large * 2, large * .82, large), .006); q = p + d * .012; c.fond(c.capsule(k * .3 + p * .7, q, .016, .014), .004); main_(c, q, V(*main) * m if main is not None else d, s)


def base_robe(c, bas=.16, plis=15, amp=.012, phase=0., taille=.56, tz=.8):
    c.d = np.minimum(c.d, c.drape([(0., bas, bas * tz, 0), (.12, bas * .92, bas * tz * .9, 0), (taille - .12, bas * .74, bas * tz * .78, 0), (taille, .098, .080, 0), (taille + .06, .094, .078, .002), (.74, .105, .078, 0), (.80, .070, .056, 0), (.835, .03, .03, 0)], plis, amp, phase))


# --- statues ------------------------------------------------------------------
def vierge():
    """Vierge couronnée, bras ouverts, manteau tombant des avant-bras (d'après la silhouette de celle de Fourvière)"""
    c = Champ((-.36, -.01, -.24), (.36, 1.02, .26), .0066); base_robe(c, .150, 17, .013, .4, .60, .82)
    for s in (-1, 1):   # pans du manteau
        P = [(.10, .045, .085, -.005), (.30, .050, .100, -.01), (.52, .058, .095, .0), (.64, .050, .070, .02), (.70, .030, .040, .03)]; d = c.drape(P, 7, .012, s * 1.1, cx=0); x = c.x
        cx = np.interp(c.y, [.10, .3, .52, .64, .70], [.128, .150, .172, .178, .165]) * s; P2 = np.array(P); ax = np.interp(c.y, P2[:, 0], P2[:, 1]); az = np.interp(c.y, P2[:, 0], P2[:, 2]); oz = np.interp(c.y, P2[:, 0], P2[:, 3]); xx = x - cx; zz = c.z - oz; t = np.arctan2(xx / ax, zz / az); r = np.sqrt((xx / ax) ** 2 + (zz / az) ** 2)
        d = (r - 1) * np.minimum(ax, az) + .011 * (1 - np.abs(np.sin(3.5 * t + 5 * c.y + s))) ** 1.4 * 1.5 - .006; d = np.maximum(np.maximum(d, .07 + .06 * np.sin(5 * t) * .5 + .02 * np.sin(9 * x + 2) - c.y), c.y - .70); c.fond(d, .016)
        bras(c, s, (.092, .742, .0), (.170, .648, .015), (.222, .702, .085), .036, .044, (.45, .75, .45))
    c.fond(c.drape([(.52, .135, .10, -.03), (.66, .15, .098, -.022), (.75, .125, .082, -.01), (.80, .085, .062, 0)], 11, .006, ouvert=.75, ep=.03), .02)  # manteau sur les épaules
    tete(c, .888, .050, .016); couronne(c, .925, .046, .006, 8); return c


def saint_michel():
    """archange terrassant le dragon : lance verticale, ailes levées"""
    c = Champ((-.30, -.01, -.34), (.34, 1.02, .30), .0066)
    # dragon
    for a, b, ra, rb in (((-.17, .05, .06), (-.05, .12, .02), .035, .06), ((-.05, .12, .02), (.12, .10, -.04), .06, .055), ((.12, .10, -.04), (.22, .16, -.06), .05, .03), ((.22, .16, -.06), (.20, .06, -.02), .03, .015), ((-.17, .05, .06), (-.2, .10, .10), .032, .024), ((-.2, .10, .10), (-.25, .05, .14), .026, .012)): c.fond(c.capsule(a, b, ra, rb), .025)
    c.ajoute(c.aile((.02, .17, -.02), 1, .10, .17, .9, .5, .008)); c.fond(c.ellipsoide((0, .02, 0), (.2, .05, .15)), .03)
    # jambes, tunique
    c.fond(c.capsule((-.03, .16, .03), (-.045, .32, .05), .024, .034), .012); c.fond(c.capsule((-.045, .32, .05), (-.02, .48, .01), .036, .052), .012); c.fond(c.capsule((.07, .13, -.03), (.06, .30, .01), .024, .034), .012); c.fond(c.capsule((.06, .30, .01), (.025, .48, 0), .036, .052), .012)
    c.fond(c.drape([(.34, .105, .085, 0), (.42, .095, .078, 0), (.50, .072, .062, 0), (.57, .066, .056, 0), (.66, .088, .066, 0), (.71, .06, .05, 0)], 13, .012, .8), .014)
    c.fond(c.capsule((-.075, .675, 0), (-.13, .74, .05), .03, .026), .015); c.fond(c.capsule((-.13, .74, .05), (-.125, .84, .08), .024, .018), .01); c.fond(c.capsule((.075, .675, 0), (.02, .60, .10), .03, .025), .015); c.fond(c.capsule((.02, .60, .10), (-.10, .62, .10), .024, .018), .01)
    c.ajoute(c.capsule((-.125, .40, .10), (-.115, 1.0, .085), .0085)); c.ajoute(c.capsule((-.126, .33, .10), (-.125, .40, .10), .002, .018))
    tete(c, .775, .043, .02, -.01, True, False, 'courts')
    for s, m in ((1, .25), (-1, .15)): c.ajoute(c.aile((s * .02, .70, -.045), s, .30, .15, .45, 1.1, .010))
    for s in (1, -1): c.ajoute(c.capsule((s * .03, .70, -.05), (s * .13, .97, -.12), .028, .008))
    return c


def ange(c=None, ph=0., livre=True):
    """ange caryatide : robe longue, ailes repliées, mains jointes sur un livre"""
    c = Champ((-.26, -.01, -.2), (.26, 1.0, .2), .0078); base_robe(c, .118, 13, .011, ph, .58, .82)
    for s in (-1, 1): c.fond(c.capsule((s * .09, .745, .0), (s * .118, .62, .035), .034, .032), .02); c.fond(c.capsule((s * .118, .62, .035), (s * .03, .64, .105), .030, .026), .015); c.ajoute(c.aile((s * .03, .74, -.05), s, .46, .17, .62, .15, .012))
    c.fond(c.boite((0, .64, .115), (.035, .045, .012), e=.004), .006); tete(c, .885, .049, .014, 0, True, False, 'longs'); return c


def saint(genre=0):
    """saint debout, manteau ; genre 0 barbu au livre, 1 évêque à la crosse, 2 sainte voilée, 3 apôtre au bâton"""
    c = Champ((-.24, -.01, -.2), (.24, 1.12 if genre == 1 else 1.0, .2), .0078); base_robe(c, .125, 14, .012, genre * 1.7, .57, .82)
    c.fond(c.drape([(.14 + .05 * (genre % 2), .150, .118, -.012), (.40, .135, .108, -.012), (.62, .125, .092, -.006), (.76, .118, .082, 0), (.80, .075, .06, 0)], 12, .012, 2 + genre, torsion=.6, ouvert=.45 + .1 * genre, ep=.03), .012)
    c.fond(c.capsule((-.10, .745, 0), (-.13, .61, .04), .036, .033), .02); c.fond(c.capsule((-.13, .61, .04), (-.045, .645, .11), .03, .024), .014); main_(c, (-.045, .645, .11), (.7, .5, .3), -1, .015, False)
    if genre in (0, 2): c.fond(c.capsule((.10, .745, 0), (.13, .61, .04), .036, .033), .02); c.fond(c.capsule((.13, .61, .04), (.05, .60, .115), .03, .024), .014); c.fond(c.boite((.03, .635, .12), (.036, .05, .013), e=.004), .006)
    else: c.fond(c.capsule((.10, .745, 0), (.155, .64, .05), .036, .032), .02); c.fond(c.capsule((.155, .64, .05), (.165, .74, .10), .028, .022), .014); c.ajoute(c.capsule((.17, .0, .105), (.165, .98, .10), .0095))
    if genre == 1:
        t = np.linspace(-.2, 4.6, 12); q = np.stack([.165 - .035 * np.cos(t) + .035, .98 + .05 + .045 * np.sin(t) * 1. , np.full(12, .10)], 1)
        for a, b in zip(q[:-1], q[1:]): c.ajoute(c.capsule(a, b, .008))
    tete(c, .885, .049, .014, 0, True, genre in (0, 3), {0: 'longs', 1: 'courts', 2: 'voile', 3: 'longs'}[genre])
    if genre == 1: x, y, z = c.p((0, .925, .0)); c.fond(np.maximum(np.maximum(np.abs(z) - .035 + .25 * np.maximum(y, 0), np.abs(x) - .046 * np.clip(1.15 - np.maximum(y - .045, 0) * 11, 0, 1)), np.maximum(-y - .01, y - .12)), .006)
    return c


def assise(genre=0):
    """allégorie assise (fleuve, commerce, justice…) ; hauteur 1 assise"""
    c = Champ((-.42, -.01, -.30), (.42, 1.06, .42), .0095); c.d = np.minimum(c.d, c.boite((0, .16, -.06), (.22, .17, .16), e=.02))
    c.fond(c.drape([(.36, .165, .13, 0), (.50, .118, .095, 0), (.62, .110, .090, 0), (.74, .125, .092, 0), (.80, .08, .065, 0)], 12, .012, genre), .03)
    for s in (-1, 1): c.fond(c.capsule((s * .08, .36, .02), (s * .10, .38, .25), .085, .068), .04); c.fond(c.capsule((s * .10, .38, .25), (s * .09, .05, .27), .066, .045), .04); c.fond(c.capsule((s * .09, .03, .27), (s * .10, .025, .36), .035, .022), .02)
    x, y, z = c.p((0, .20, .16)); t = np.arctan2(x, z + .05); c.fond(np.maximum(np.maximum(np.sqrt((x / .19) ** 2 + (z / .15) ** 2) - 1, 0) * .12 + .014 * (1 - np.abs(np.sin(7 * t + 4 * y))) - .012 + np.maximum(np.abs(y) - .17, 0), -y - .19), .03)
    c.fond(c.capsule((.12, .75, 0), (.22, .60, .05), .044, .036), .02); c.fond(c.capsule((.22, .60, .05), (.27, .70 if genre else .50, .17), .034, .026), .015); c.fond(c.capsule((-.12, .75, 0), (-.20, .60, .03), .044, .036), .02); c.fond(c.capsule((-.20, .60, .03), (-.10, .48, .20), .034, .026), .015)
    if genre == 0: c.fond(c.capsule((.26, .06, .18), (.28, .48, .18), .06, .045), .02)
    else: c.ajoute(c.capsule((.28, .02, .18), (.27, 1.02, .165), .011))
    tete(c, .915, .062, .02, 0, True, genre == 0, 'longs'); return c


def lion():
    """lion couché, tête droite ; longueur 1 le long de x, regarde +x"""
    c = Champ((-.55, -.01, -.22), (.62, .66, .22), .010); c.fond(c.capsule((-.34, .17, 0), (.16, .22, 0), .15, .155), .05); c.fond(c.capsule((.16, .22, 0), (.28, .36, 0), .16, .13), .05)
    for s in (-1, 1): c.fond(c.capsule((-.34, .14, s * .11), (-.12, .06, s * .15), .10, .05), .04); c.fond(c.capsule((-.12, .045, s * .15), (-.02, .035, s * .15), .042, .035), .02); c.fond(c.capsule((.18, .16, s * .10), (.20, .05, s * .11), .06, .045), .03); c.fond(c.capsule((.20, .045, s * .11), (.50, .04, s * .11), .044, .042), .02)
    x, y, z = c.p((.30, .43, 0)); a = np.arctan2(z, y); c.fond(c.ellipsoide((.28, .40, 0), (.13, .20, .175)) + .012 * np.sin(a * 13 + x * 20) * np.sin(x * 40 + 2 * a), .03)
    c.fond(c.ellipsoide((.38, .46, 0), (.10, .10, .09)), .02); c.fond(c.capsule((.42, .43, 0), (.485, .415, 0), .055, .045), .02); c.fond(c.ellipsoide((.525, .435, 0), (.018, .016, .024)), .008)
    for s in (-1, 1): c.creuse(c.ellipsoide((.46, .485, s * .045), (.02, .013, .018)), .008); c.fond(c.ellipsoide((.33, .56, s * .075), (.02, .03, .025)), .01)
    c.creuse(c.capsule((.50, .395, -.03), (.50, .395, .03), .008), .008); c.fond(c.capsule((-.46, .10, .0), (-.42, .05, .16), .022, .02), .015); c.fond(c.capsule((-.42, .05, .16), (-.18, .03, .21), .02, .03), .01); return c


FAB = dict(vierge=vierge, saint_michel=saint_michel, ange=ange, saint0=lambda: saint(0), saint1=lambda: saint(1), saint2=lambda: saint(2), saint3=lambda: saint(3), assise0=lambda: assise(0), assise1=lambda: assise(1), lion=lion)


def statue_modelee(nom, tri=3000, neuf=False):
    f = f'{DOS}st_{nom}_{tri}.bin'
    if neuf or not os.path.exists(f):
        v, t = FAB[nom]().maille(); np.asarray(v, 'f4').tofile(f + '.v'); np.asarray(t, 'u4').tofile(f + '.t')
        subprocess.run(['node', os.path.join(ICI_, 'allege.mjs'), f + '.v', f + '.t', f, str(tri)], check=True, stdout=subprocess.DEVNULL); os.remove(f + '.v'); os.remove(f + '.t')
    return Soupe(np.fromfile(f, 'f4').reshape(-1, 3, 3).astype(float), A=62., O=1)


if __name__ == '__main__':
    import cv2, time
    noms = sys.argv[1:] or list(FAB); os.makedirs('/tmp/v', exist_ok=True); S = []; gris = enregistre('gris', np.full((8, 8, 3), (150, 165, 180), np.uint8))
    for i, n in enumerate(noms):
        t = time.time(); s = statue_modelee(n, 6000, True); print(n, len(s), 'triangles', round(time.time() - t, 1), 's', s.boite()[0].round(2), s.boite()[1].round(2)); S += [s.bouge(t=(i * .85, 0, 0)), s.bouge(roty(np.pi * .75), (i * .85, 0, -1.6))]
    s = joint(S); s.T[:] = gris; s.U[:] = 4; from apercu import rend
    im = rend(s, [((.425 * (len(noms) - 1), 1.0, 2.2 + .82 * len(noms)), (.425 * (len(noms) - 1), .45, -.5), 32)], 1900, 1000, ss=2, ao=True); cv2.imwrite('/tmp/v/statues.jpg', im[0], [1, 90])
