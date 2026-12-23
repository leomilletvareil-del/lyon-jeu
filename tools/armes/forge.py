"""Atelier de modelage des armes (Blender sans interface). Toutes les formes sont inventées.
Repère d'une arme, en mètres : x = gauche, y = haut, z = vers le canon ; origine = creux de la paume droite.
Les profils sont donnés en (z, y) avec un rayon d'arrondi facultatif : (z, y) ou (z, y, r)."""
import bpy, bmesh, math, json, os
import numpy as np
from mathutils import Matrix, Vector
MATS = ['bruni', 'acier', 'poly', 'lisse', 'gomme', 'bois', 'laiton', 'alu', 'peint', 'cuir', 'optique', 'lueur', 'tissu', 'verre', 'papier', 'marque']
M = {n: i for i, n in enumerate(MATS)}

def vide():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.engine = 'CYCLES'
def _lie(me, nom='o'):
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o
def _applique(o):
    """Objet courbe ou à modificateurs -> maillage simple."""
    d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d); q = _lie(me, o.name); v = o.data; bpy.data.objects.remove(o)
    (bpy.data.curves if isinstance(v, bpy.types.Curve) else bpy.data.meshes).remove(v); return q
def arrondi(pts, pas=.0016):
    """Contour fermé avec congés : [(a, b, r?)…] -> points."""
    n = len(pts); out = []
    for i in range(n):
        p = np.array(pts[i][:2], float); r = pts[i][2] if len(pts[i]) > 2 else 0
        if r <= 0: out.append(p); continue
        a = np.array(pts[i - 1][:2], float) - p; b = np.array(pts[(i + 1) % n][:2], float) - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); a /= la; b /= lb; c = np.clip(a @ b, -1, 1); t = math.acos(c)
        if t > math.pi - .02: out.append(p); continue
        d = r / math.tan(t / 2); m = min(la, lb) * .49
        if d > m: d = m; r = d * math.tan(t / 2)
        p0, p1 = p + a * d, p + b * d; bis = (a + b) / np.linalg.norm(a + b); ce = p + bis * (r / math.sin(t / 2)); a0 = math.atan2(*(p0 - ce)[::-1]); a1 = math.atan2(*(p1 - ce)[::-1]); da = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        k = max(2, min(9, int(abs(da) * r / pas) + 1, int(abs(da) / .30) + 2)) if r > .0012 else 2
        for q in range(k + 1): out.append(ce + r * np.array([math.cos(a0 + da * q / k), math.sin(a0 + da * q / k)]))
    return out
def _courbe(contours, epaisseur, biseau, res):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; b = min(biseau, epaisseur * .49); c.extrude = max(1e-5, epaisseur / 2 - b); c.bevel_depth = b; c.bevel_resolution = res; c.offset = -b
    for P in contours:
        s = c.splines.new('POLY'); s.points.add(len(P) - 1); s.use_cyclic_u = True
        for i, p in enumerate(P): s.points[i].co = (p[0], p[1], 0, 1)
    return _applique(_lie(c))
def transforme(o, mat): o.data.transform(mat); return o
def tourne(o, axe, angle, centre=(0, 0, 0)):
    c = Vector(centre); return transforme(o, Matrix.Translation(c) @ Matrix.Rotation(angle, 4, axe) @ Matrix.Translation(-c))
def bouge(o, x=0, y=0, z=0): return transforme(o, Matrix.Translation((x, y, z)))
def miroir(o):
    o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); o.data.flip_normals(); return o
def copie(o): q = o.copy(); q.data = o.data.copy(); bpy.context.scene.collection.objects.link(q); return q

def plaque(contour, largeur, biseau=.0012, trous=(), res=1, x=0.):
    """Silhouette de profil (z, y) épaissie en x."""
    o = _courbe([arrondi(contour)] + [arrondi(t) for t in trous], largeur, biseau, res)
    return transforme(o, Matrix(((0, 0, -1, x), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1))))      # X courbe -> z, Y -> y, Z -> -x
def barre(section, z0, z1, biseau=.0010, trous=(), res=1):
    """Section (x, y) étirée de z0 à z1."""
    o = _courbe([arrondi(section)] + [arrondi(t) for t in trous], z1 - z0, biseau, res); return bouge(o, z=(z0 + z1) / 2)
def dalle(contour, y0, y1, biseau=.001, trous=(), res=1):
    """Contour vu de dessus (x, z) étiré de y0 à y1."""
    o = _courbe([arrondi(contour)] + [arrondi(t) for t in trous], y1 - y0, biseau, res); return transforme(o, Matrix(((1, 0, 0, 0), (0, 0, -1, (y0 + y1) / 2), (0, 1, 0, 0), (0, 0, 0, 1))))
def rect(l, h, r=0., cx=0., cy=0.): return [(cx - l / 2, cy - h / 2, r), (cx + l / 2, cy - h / 2, r), (cx + l / 2, cy + h / 2, r), (cx - l / 2, cy + h / 2, r)]
def boite(x, y, z, l, h, p, biseau=.0008, res=0, r=0.): return bouge(barre(rect(l, h, r), -p / 2, p / 2, biseau, (), res), x, y, z)
def _maille(P, F, lisse=True):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(p) for p in P], [], [tuple(f) for f in F]); me.validate(); me.update(); return _lie(me)
def tour(profil, n=24, axe='z', centre=(0, 0, 0), phase=0., arc=None):
    """Solide de révolution. profil = [(r, s)…] de l'arrière vers l'avant ; r = 0 aux bouts ferme la pointe."""
    P, F, R = [], [], []
    for r, s in profil:
        if r < 1e-7: R.append([len(P)]); P.append((0, 0, s)); continue
        R.append(list(range(len(P), len(P) + n))); P += [(r * math.cos(phase + 2 * math.pi * k / n), r * math.sin(phase + 2 * math.pi * k / n), s) for k in range(n)]
    for a, b in zip(R, R[1:]):
        for k in range(n):
            q = (k + 1) % n
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: F.append((a[0], b[q], b[k]))
            elif len(b) == 1: F.append((a[k], a[q], b[0]))
            else: F.append((a[k], a[q], b[q], b[k]))
    if len(R[0]) > 1: F.append(tuple(reversed(R[0])))
    if len(R[-1]) > 1: F.append(tuple(R[-1]))
    o = _maille(P, F)
    if axe == 'x': transforme(o, Matrix.Rotation(math.pi / 2, 4, 'Y'))
    if axe == 'y': transforme(o, Matrix.Rotation(-math.pi / 2, 4, 'X'))
    return bouge(o, *centre)
def cyl(r, z0, z1, n=20, b=.0006, axe='z', centre=(0, 0, 0), phase=0.): b = min(b, r * .45, abs(z1 - z0) * .45); return tour([(r - b, z0), (r, z0 + b), (r, z1 - b), (r - b, z1)], n, axe, centre, phase)
def tube(r, ri, z0, z1, n=22, b=.0006, fond=None, axe='z', centre=(0, 0, 0)):
    """Tube creux, ouvert vers l'avant (canon) : fond = profondeur du trou."""
    f = fond if fond is not None else (z1 - z0) * .9; return tour([(r - b, z0), (r, z0 + b), (r, z1 - b), (r - b, z1), (ri + b * .7, z1), (ri, z1 - b * .7), (ri, z1 - f), (0, z1 - f - ri * .3)], n, axe, centre)
def loft(sections, n=20, bouts=(.35, .35)):
    """Peau tendue entre des sections : dict(c=(x,y,z), u=(x,y,z), v=(x,y,z), a=demi-largeur selon u, b=demi-largeur selon v, p=exposant 2 rond … 6 carré). bouts : arrondi des extrémités."""
    S = [dict(s) for s in sections]
    def anneau(s, k=1., d=0.):
        c, u, v = (np.array(s[q], float) for q in 'cuv'); u /= np.linalg.norm(u); v /= np.linalg.norm(v); w = np.cross(u, v); p = s.get('p', 2.4); O = []
        for i in range(n):
            t = 2 * math.pi * (i + .5) / n; ct, st = math.cos(t), math.sin(t); r = (abs(ct) ** p + abs(st) ** p) ** (-1 / p); O.append(c + u * (s['a'] * k * r * ct) + v * (s['b'] * k * r * st) + w * d)
        return O
    A = []; e0, e1 = (min(S[0]['a'], S[0]['b']) * bouts[0], min(S[-1]['a'], S[-1]['b']) * bouts[1])
    if e0 > 0: A += [anneau(S[0], .55, -e0), anneau(S[0], .86, -e0 * .72)]
    A += [anneau(s) for s in S]
    if e1 > 0: A += [anneau(S[-1], .86, e1 * .72), anneau(S[-1], .55, e1)]
    P = [p for a in A for p in a]; F = [tuple(range(n))[::-1], tuple(range((len(A) - 1) * n, len(A) * n))]
    for a in range(len(A) - 1):
        for i in range(n): j = (i + 1) % n; F.append((a * n + i, a * n + j, (a + 1) * n + j, (a + 1) * n + i))
    o = _maille(P, F); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def boudin(chemin, r, n=12, p=2., ecrase=1., bouts=.5, haut=(1, 0, 0)):
    """Barre de section ronde (ou superellipse) le long d'un chemin [(x, y, z, r?)…]. haut : direction du petit axe."""
    C = [np.array(c[:3], float) for c in chemin]; Rr = [c[3] if len(c) > 3 else r for c in chemin]; S = []
    for i, c in enumerate(C):
        t = C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]; t /= np.linalg.norm(t); u = np.array(haut, float); u -= t * (u @ t); u /= np.linalg.norm(u); v = np.cross(t, u); S.append(dict(c=c, u=u, v=v, a=Rr[i] * ecrase, b=Rr[i], p=p))
    return loft(S, n, (bouts, bouts))
def fuseau(S, etages=14, n=24, p=2.5, bouts=(.35, .35), droit=0.):
    """Peau lisse le long d'une ligne : S = [(z, y, demi-largeur, demi-hauteur, p?)…], sections perpendiculaires à la ligne (droit = 1 : verticales)."""
    from scipy.interpolate import CubicSpline, PchipInterpolator
    A = np.array([(q[0], q[1], q[2], q[3], q[4] if len(q) > 4 else p) for q in S], float); t = np.r_[0, np.cumsum(np.hypot(np.diff(A[:, 0]), np.diff(A[:, 1])))]; C = CubicSpline(t, A[:, :2]); G = PchipInterpolator(t, A[:, 2:]); u = np.linspace(0, t[-1], etages); c, d, g = C(u), C(u, 1), G(u); L = []
    for i in range(etages): dz, dy = d[i]; m = math.hypot(dz, dy); dz, dy = dz / m, dy / m; dy *= 1 - droit; s = 1 if dz >= 0 else -1; L.append(dict(c=(0, c[i][1], c[i][0]), u=(1, 0, 0), v=(0, abs(dz), -dy * s) if abs(dz) > .02 else (0, 0, 1), a=g[i][0], b=g[i][1], p=g[i][2]))
    return loft(L, n, bouts)
def arc(c, r, a0, a1, n, plan='zy', x=0.):
    """Points d'un arc : plan zy -> (x, y, z)."""
    L = []
    for i in range(n + 1): a = a0 + (a1 - a0) * i / n; L.append((x, c[1] + r * math.sin(a), c[0] + r * math.cos(a)))
    return L
def coupe(o, *outils, mode='DIFFERENCE'):
    t = unit(outils) if len(outils) > 1 else outils[0]; m = o.modifiers.new('b', 'BOOLEAN'); m.operation = mode; m.solver = 'EXACT'; m.use_self = True; m.object = t; bpy.context.view_layer.update(); q = _applique(o); me = t.data; bpy.data.objects.remove(t); bpy.data.meshes.remove(me)
    bm = bmesh.new(); bm.from_mesh(q.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=5e-6); bmesh.ops.dissolve_limit(bm, angle_limit=.012, verts=bm.verts, edges=bm.edges); bm.to_mesh(q.data); bm.free(); return q
def unit(L):
    bm = bmesh.new()
    for o in L: bm.from_mesh(o.data)
    me = bpy.data.meshes.new('u'); bm.to_mesh(me); bm.free()
    for o in L: d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d)
    return _lie(me)
def rail(z0, z1, y, l=.0195, pas=.0092, dent=.0050, h=.0042, sens=1):
    """Rail à crans pour accessoires (dessin maison : crans arrondis, base en queue d'aronde)."""
    s = sens; L = [barre([(-l * .36, y), (l * .36, y), (l * .5, y + s * h * .55, .0004), (l * .42, y + s * h), (-l * .42, y + s * h), (-l * .5, y + s * h * .55, .0004)][::s], z0, z1, .0004, (), 0)]
    k = int((z1 - z0) / pas); d = ((z1 - z0) - (k - 1) * pas) / 2
    for i in range(k): L.append(barre([(-l * .40, y + s * h * .8), (l * .40, y + s * h * .8), (l * .48, y + s * (h + .0012)), (l * .40, y + s * (h + .0026)), (-l * .40, y + s * (h + .0026)), (-l * .48, y + s * (h + .0012))][::s], z0 + d + i * pas - dent / 2, z0 + d + i * pas + dent / 2, .0004, (), 0))
    return unit(L)
def vis(x, y, z, r=.0026, h=.0008, sens=1, n=10):
    """Tête de vis fendue sur un flanc (axe x)."""
    o = tour([(r, 0), (r, h * .6), (r * .8, h), (r * .30, h), (r * .28, h * .2), (0, h * .2)], n, 'x'); 
    if sens < 0: miroir(o)
    return bouge(o, x, y, z)
def texte(t, taille, x, y, z, cote=1, angle=0., police='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', espace=1.05):
    """Marquage peint sur un flanc : cote = +1 à gauche, -1 à droite ; (y, z) = début du texte."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = taille; c.resolution_u = 1; c.space_character = espace; c.fill_mode = 'FRONT'
    if os.path.exists(police): c.font = bpy.data.fonts.load(police, check_existing=True)
    o = _applique(_lie(c)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.dissolve_limit(bm, angle_limit=.12, verts=bm.verts, edges=bm.edges); bm.to_mesh(o.data); bm.free()
    if angle: transforme(o, Matrix.Rotation(angle, 4, 'Z'))
    # vue de gauche (+x) : le texte se lit vers -z ; vue de droite : vers +z
    R = Matrix(((0, 0, 1, x), (0, 1, 0, y), (-1, 0, 0, z), (0, 0, 0, 1))) if cote > 0 else Matrix(((0, 0, -1, x), (0, 1, 0, y), (1, 0, 0, z), (0, 0, 0, 1)))
    return transforme(o, R)

class Arme:
    """Pièces d'une arme : a.met('corps', 'bruni', objet, …)."""
    def __init__(s, nom, **fiche): vide(); s.nom = nom; s.P = {}; s.fiche = dict(nom=nom, pivots={}, points={}, **fiche)
    def met(s, piece, mat, *objs, lisse=38):
        for o in objs:
            me = o.data; me.materials.clear(); a = me.attributes.get('mat') or me.attributes.new('mat', 'INT', 'FACE'); a.data.foreach_set('value', np.full(len(me.polygons), M[mat], np.int32)); o['lisse'] = lisse; s.P.setdefault(piece, []).append(o)
        return objs[0]
    def pivot(s, piece, x, y, z): s.fiche['pivots'][piece] = [round(v, 5) for v in (x, y, z)]
    def point(s, nom, x, y, z): s.fiche['points'][nom] = [round(v, 5) for v in (x, y, z)]
    def normales(s):
        for L in s.P.values():
            for o in L:
                me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6); bm.normal_update(); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(o['lisse'])); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.mode = 'FACE_AREA'; w.weight = 100; w.keep_sharp = True; w.thresh = .01
    def reunit(s):
        """Applique les normales, fusionne par pièce. Renvoie {piece: objet}."""
        s.normales(); d = bpy.context.evaluated_depsgraph_get(); R = {}
        for k, L in s.P.items():
            V, N, F, MA, n = [], [], [], [], 0
            for o in L:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d); me.calc_loop_triangles(); nl = len(me.loops); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); li = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', li); cn = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', cn)
                t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', t); tp = np.empty(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('polygon_index', tp); ma = np.empty(len(me.polygons), np.int32); me.attributes['mat'].data.foreach_get('value', ma)
                V.append(v[li]); N.append(cn.reshape(-1, 3)); F.append(t.reshape(-1, 3) + n); MA.append(ma[tp]); n += nl; bpy.data.meshes.remove(me)
            R[k] = dict(P=np.concatenate(V), N=np.concatenate(N), F=np.concatenate(F), mat=np.concatenate(MA))
            P, F = R[k]['P'], R[k]['F']; ar = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1); ok = ar > 1e-11; R[k]['F'], R[k]['mat'] = F[ok], R[k]['mat'][ok]
        return R
