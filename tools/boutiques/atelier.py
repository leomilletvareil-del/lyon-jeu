"""Atelier Blender (module bpy, sans interface) : petites fonctions pour monter des décors de boutique avec des modèles libres et des photos de matière.
Repère Blender : la vitrine est le plan y = 0, la pièce s'enfonce vers y > 0, x va vers la droite vu de la rue, z = haut."""
import os; os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
import bpy, bmesh, sys, math, json, random, warnings, numpy as np, cv2; warnings.filterwarnings("ignore", category=DeprecationWarning)
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, ICI + '/../rendu']
import modeles, acg_loin as acg   # les archives locales ont été effacées : images prises une par une
from mathutils import Matrix, Vector
TMP = '/home/claude/raw/eq_boutiques/tex/'; os.makedirs(TMP, exist_ok=True)
R = random.Random(1)
hx = lambda h: tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[k:k + 2], 16) / 255) for k in (0, 2, 4))
def rvb(c): return hx(c) if isinstance(c, str) else c

# ---------- matières ----------
_im, _mat = {}, {}
def photo(ident, quoi='Color', cote=1024):
    """image Blender d'une matière ambientCG (CC0) copiée dans un dossier de travail"""
    k = (ident, quoi)
    if k not in _im:
        p = acg.fichier(ident, quoi)
        if not p: _im[k] = None; return None
        _im[k] = bpy.data.images.load(p)
        if quoi != 'Color': _im[k].colorspace_settings.name = 'Non-Color'
    return _im[k]
def image_np(nom, arr):
    """image Blender depuis un tableau (h, w, 3) uint8 RVB"""
    p = f'{TMP}{nom}.png'; cv2.imwrite(p, arr[..., ::-1]); return bpy.data.images.load(p)
def moyenne(ident):
    im = acg.carte(ident, 'Color')[::8, ::8, ::-1].astype(np.float32) / 255; return np.where(im <= .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4).mean((0, 1))
def filtre(c, tex):
    """facteur qui amène la photo à la teinte moyenne voulue, sans pousser les couleurs"""
    m = np.maximum(moyenne(tex), .02); q = np.array(c) / m; l = float(np.array(c) @ [.2126, .7152, .0722]) / float(m @ np.array([.2126, .7152, .0722])); return np.clip(l * (q / l) ** .55, 0, 12)
def mat(nom=None, c='FFFFFF', r=.6, m=0., tex=None, t=1., verre=0., emet=0., rel=1., objet=False, img=None, vernis=0., brut=False):
    """c teinte (couleur moyenne voulue ; brut = simple filtre) ; tex = identifiant ambientCG projeté en boîte tous les t mètres ; objet = couleur prise sur l'objet ; img = image plaquée par les UV"""
    k = nom or repr((c, r, m, tex, t, verre, emet, rel, objet, getattr(img, 'name', None), vernis))
    if k in _mat: return _mat[k]
    M = bpy.data.materials.new(k); M.use_nodes = True; N, L = M.node_tree.nodes, M.node_tree.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rvb(c), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    if verre: b.inputs['Transmission Weight'].default_value = verre
    if vernis: b.inputs['Coat Weight'].default_value = vernis
    if emet: b.inputs['Emission Color'].default_value = (*rvb(c), 1); b.inputs['Emission Strength'].default_value = emet
    src = None
    if objet: o = N.new('ShaderNodeObjectInfo'); src = o.outputs['Color']
    if tex:
        g = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / t,) * 3; L.new(g.outputs['Object'], mp.inputs['Vector'])
        def im(q):
            i = photo(tex, q)
            if i is None: return None
            n = N.new('ShaderNodeTexImage'); n.image = i; n.projection = 'BOX'; n.projection_blend = .1; L.new(mp.outputs['Vector'], n.inputs['Vector']); return n
        i = im('Color'); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1
        L.new(i.outputs['Color'], x.inputs[6]); x.inputs[7].default_value = (*(rvb(c) if brut or c == 'FFFFFF' and not objet else filtre(rvb(c), tex)), 1)
        if src:
            g2 = N.new('ShaderNodeMix'); g2.data_type = 'RGBA'; g2.blend_type = 'MULTIPLY'; g2.inputs['Factor'].default_value = 1; L.new(src, g2.inputs[6]); g2.inputs[7].default_value = (*(1 / np.maximum(moyenne(tex), .05)), 1); L.new(g2.outputs[2], x.inputs[7])
        src = x.outputs[2]; q = im('Roughness')
        if q and r == .6: L.new(q.outputs['Color'], b.inputs['Roughness'])
        q = im('NormalGL')
        if q and rel: nn = N.new('ShaderNodeNormalMap'); nn.inputs['Strength'].default_value = rel; L.new(q.outputs['Color'], nn.inputs['Color']); L.new(nn.outputs['Normal'], b.inputs['Normal'])
    if img: n = N.new('ShaderNodeTexImage'); n.image = img; src = n.outputs['Color']
    if img and emet: L.new(src, b.inputs['Emission Color'])
    if src: L.new(src, b.inputs['Base Color'])
    M['ly'] = json.dumps(dict(c=[float(v) for v in rvb(c)], blanc=c == 'FFFFFF', r=r, m=m, tex=tex, t=t, verre=verre, emet=emet, rel=rel, objet=objet, img=bpy.path.abspath(img.filepath) if img else None, vernis=vernis, brut=brut))   # relu par tools/interieurs/cuisson.py
    _mat[k] = M; return M
BLANC = lambda: mat('blanc', 'EDEBE6', .55)

# ---------- objets ----------
class ici:
    """with ici(x, y, rot°) : tout ce qu'on pose dedans est exprimé dans ce repère local"""
    pile = [Matrix.Identity(4)]
    def __init__(s, x=0, y=0, rot=0, z=0): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
    def __enter__(s): ici.pile.append(ici.pile[-1] @ s.m)
    def __exit__(s, *a): ici.pile.pop()
def objet(me, x=0, y=0, z=0, rot=0, s=1, c=None, nom='o', rx=0, ry=0):
    if len(ici.pile) > 1: M = ici.pile[-1]; x, y, z = M @ Vector((x, y, z)); rot += M.to_euler().z
    o = bpy.data.objects.new(nom, me); o.location = (x, y, z); o.rotation_euler = (rx, ry, rot); o.scale = (s, s, s) if np.isscalar(s) else s
    if c is not None: o.color = (*rvb(c), 1)
    bpy.context.scene.collection.objects.link(o); return o
_mod = {}
def modele(cle):
    """maillage unique d'un modèle téléchargé : posé au sol, centré, face avant vers -y"""
    if cle in _mod: return _mod[cle]
    avant = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=modeles.chemin(cle)); neufs = [o for o in bpy.data.objects if o not in avant]
    bpy.context.view_layer.update(); bm = bmesh.new(); mats = []; me = bpy.data.meshes.new(cle)
    for o in neufs:
        if o.type != 'MESH': continue
        d = o.data; d.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: d.flip_normals()
        idx = []
        for q in (d.materials or [None]):
            if q not in mats: mats.append(q)
            idx.append(mats.index(q))
        n0 = len(bm.faces)
        if not d.uv_layers: d.uv_layers.new(name='UVMap')
        for i, l in enumerate(d.uv_layers):
            if i == 0: l.name = 'UVMap'
        while len(d.uv_layers) > 1: d.uv_layers.remove(d.uv_layers[-1])
        bm.from_mesh(d); bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]: f.material_index = idx[min(f.material_index, len(idx) - 1)]
    bm.to_mesh(me); bm.free()
    for q in mats: me.materials.append(q)
    for o in neufs: bpy.data.objects.remove(o, do_unlink=True)
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); a, b = v.min(0), v.max(0)
    me.transform(Matrix.Translation((-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, -a[2]))); me['dim'] = [float(q) for q in b - a]; _mod[cle] = me; return me
def pose(cle, x, y, z=0, rot=0, h=None, l=None, s=1, **k):
    """pose un modèle ; h = hauteur voulue, l = largeur voulue"""
    me = modele(cle); d = me['dim']
    if h: s = h / d[2]
    if l: s = l / d[0]
    return objet(me, x, y, z, math.radians(rot), s, **k)
def dim(cle): return modele(cle)['dim']
def maillage(nom, V, F, m, uv=None, lisse=False):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.materials.append(m)
    if uv is not None:
        l = me.uv_layers.new(name='UVMap'); q = np.array(uv, np.float32)[[i for f in F for i in f]] if len(uv) == len(V) else np.array(uv, np.float32); l.data.foreach_set('uv', q.ravel())
    if lisse: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update(); return me
def boite(x0, x1, y0, y1, z0, z1, m, bis=0.0, c=None, rot=0):
    """boîte (centrée sur elle-même pour que la matière ne se déforme pas), arêtes cassées de bis mètres"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); d = (x1 - x0, y1 - y0, z1 - z0)
    for v in bm.verts: v.co = Vector((v.co.x * d[0], v.co.y * d[1], v.co.z * d[2]))
    if bis: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bis, segments=2, affect='EDGES')
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); me.materials.append(m); return objet(me, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, rot, c=c)
_pt = {}
def petit(l, p, h, m, bis=.004):
    """maillage de petite boîte partagé (posé au sol)"""
    k = (round(l, 3), round(p, 3), round(h, 3), m.name)
    if k not in _pt: o = boite(-l / 2, l / 2, -p / 2, p / 2, 0, h, m, min(bis, l / 5, p / 5, h / 5)); me = o.data; me.transform(Matrix.Translation((0, 0, h / 2))); bpy.data.objects.remove(o); _pt[k] = me
    return _pt[k]
def cyl(x, y, z0, z1, r, m, n=24, r2=None, c=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0); me = bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); me.materials.append(m)
    me.polygons.foreach_set('use_smooth', [len(p.vertices) == 4 for p in me.polygons]); return objet(me, x, y, (z0 + z1) / 2, c=c)
def tour(profil, m, n=24, nom='t'):
    """solide de révolution : profil [(r, z)…]"""
    V, F = [], []
    for r, z in profil: V += [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)]
    for i in range(len(profil) - 1): F += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    return maillage(nom, V, F, m, lisse=True)
def tube(P, r, m, n=8, ferme=False):
    """tube le long d'une ligne brisée"""
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 2; s = c.splines.new('POLY'); s.points.add(len(P) - 1); s.use_cyclic_u = ferme; P = [ici.pile[-1] @ Vector(p) for p in P]
    for q, p in zip(s.points, P): q.co = (*p, 1)
    c.materials.append(m); o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); return o
def tableau(x, y, z, l, h, im, m_cadre=None, face='fond', ep=.03, marge=0.):
    """image encadrée accrochée ; face : 'fond' (regarde -y), 'g' (mur gauche, regarde +x), 'd' (mur droit)"""
    mi = im if isinstance(im, bpy.types.Material) else mat(None, r=.5, img=im)
    q = maillage('im', [(-l / 2, -ep - .002, -h / 2), (l / 2, -ep - .002, -h / 2), (l / 2, -ep - .002, h / 2), (-l / 2, -ep - .002, h / 2)], [(0, 1, 2, 3)], mi, [(0, 0), (1, 0), (1, 1), (0, 1)]); rot = {'fond': 0, 'g': math.pi / 2, 'd': -math.pi / 2}[face]
    o = objet(q, x, y, z, rot)
    if m_cadre:
        b = marge or .035; k = bpy.data.meshes.new('k'); bm = bmesh.new(); 
        for a in ((-l / 2 - b, l / 2 + b, -h / 2 - b, -h / 2), (-l / 2 - b, l / 2 + b, h / 2, h / 2 + b), (-l / 2 - b, -l / 2, -h / 2, h / 2), (l / 2, l / 2 + b, -h / 2, h / 2)):
            g = bmesh.ops.create_cube(bm, size=1)['verts']
            for v in g: v.co = Vector(((a[0] + a[1]) / 2 + v.co.x * (a[1] - a[0]), -ep / 2 - .006 + v.co.y * (ep + .012), (a[2] + a[3]) / 2 + v.co.z * (a[3] - a[2])))
        bm.to_mesh(k); bm.free(); k.materials.append(m_cadre); objet(k, x, y, z, rot)
    return o

# ---------- images peintes (tableaux, affiches) ----------
def toile(graine, w=384, h=384, genre=None):
    """petit tableau inventé : champs de couleur, paysage ou portrait abstrait"""
    g = np.random.default_rng(graine); genre = genre or ('champ', 'paysage', 'taches', 'lignes')[graine % 4]; pal = [(214, 196, 160), (44, 62, 80), (180, 72, 48), (222, 168, 72), (92, 122, 108), (236, 228, 214), (28, 30, 34), (142, 172, 190), (120, 40, 52)]
    P = [np.array(pal[k], np.float32) for k in g.permutation(len(pal))]; im = np.ones((h, w, 3), np.float32) * P[0]
    n = lambda s: cv2.GaussianBlur(g.standard_normal((h, w)).astype(np.float32), (0, 0), s) * s * 3
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if genre == 'champ':
        for k in range(1, 4): y0 = g.uniform(.05, .6) * h; hh = g.uniform(.15, .4) * h; a = 1 / (1 + np.exp(-(np.minimum(yy - y0, y0 + hh - yy) + n(9) * 4) / 4)) * (1 / (1 + np.exp(-(np.minimum(xx - .08 * w, .92 * w - xx) + n(9) * 4) / 4))); im = im * (1 - a[..., None]) + P[k] * a[..., None]
    elif genre == 'paysage':
        im = np.array([214, 222, 226]) * (1 - yy / h)[..., None] + np.array([238, 206, 160]) * (yy / h)[..., None]
        for k in range(5): c = h * (.42 + .12 * k) + n(28)[0] * 26 + n(7)[1] * 6; a = (yy > c).astype(np.float32); t = np.array([132, 150, 158]) * (1 - k / 5) + np.array([56, 74, 48]) * k / 5; im = im * (1 - a[..., None]) + t * a[..., None]
    elif genre == 'taches':
        for k in range(22): r = g.uniform(.03, .2) * w; a = ((xx - g.uniform(0, w)) ** 2 + (yy - g.uniform(0, h)) ** 2 + n(5) * r * 3 < r * r).astype(np.float32); a = cv2.GaussianBlur(a, (0, 0), 1.2); im = im * (1 - a[..., None] * .85) + P[1 + k % 6] * a[..., None] * .85
    else:
        for k in range(26): a = np.zeros((h, w), np.float32); cv2.line(a, tuple(int(v) for v in g.uniform(0, w, 2)), tuple(int(v) for v in g.uniform(0, w, 2)), 1, int(g.integers(2, 16)), cv2.LINE_AA); im = im * (1 - a[..., None]) + P[1 + k % 6] * a[..., None]
    im = im * (1 + .05 * n(1.2)[..., None]); return np.clip(im, 0, 255).astype(np.uint8)
def im_toile(graine, w=384, h=384, genre=None): return image_np(f'toile_{graine}_{w}_{h}', toile(graine, w, h, genre))
def mots(L, w, h, fond=(30, 32, 34), encre=(236, 232, 222), police=None, taille=40):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (w, h), fond); d = ImageDraw.Draw(im); y = taille * .6
    for t in L:
        s = taille * (1.5 if t.startswith('#') else 1); f = ImageFont.truetype(police, int(s)) if police else ImageFont.load_default(int(s)); t = t.lstrip('#'); d.text((w / 2, y), t, font=f, fill=encre, anchor='ma'); y += s * 1.28
    return np.array(im)

# ---------- lumière et rendu ----------
def lampe(x, y, z, W=40, c='FFD9A8', r=.08, l=None, vise=None):
    if l: d = bpy.data.lights.new('a', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = l
    else: d = bpy.data.lights.new('p', 'POINT'); d.shadow_soft_size = r
    d.energy = W; d.color = rvb(c); o = bpy.data.objects.new('l', d); o.location = ici.pile[-1] @ Vector((x, y, z)); bpy.context.scene.collection.objects.link(o)
    if vise: o.rotation_euler = (Vector(vise) - Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler()
    return o
def spot(x, y, z, vise, W=60, c='FFE2BC', a=60):
    d = bpy.data.lights.new('s', 'SPOT'); d.energy = W; d.color = rvb(c); d.spot_size = math.radians(a); d.spot_blend = .7; d.shadow_soft_size = .03; o = bpy.data.objects.new('s', d); o.location = (x, y, z); o.rotation_euler = (Vector(vise) - Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def vide():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for l in list(bpy.data.lights): bpy.data.lights.remove(l)
    for c in list(bpy.data.curves): bpy.data.curves.remove(c)
def scene(w, h, ech=64):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = ech; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; s.render.threads_mode = 'FIXED'; s.render.threads = 2; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.film_transparent = False
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.05, .055, .06, 1); return s
def rend(p):
    s = bpy.context.scene; s.render.filepath = p
    bpy.ops.render.render(write_still=True); i = bpy.data.images.load(p, check_existing=False); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h, w, 4)[::-1, :, 2::-1].copy()  # BVR
def profondeur(p, axe=1, maxi=8.):
    """distance derrière la vitrine, un seul échantillon net par pixel"""
    s = bpy.context.scene; c = s.cycles; g = (c.samples, c.use_denoising, s.render.filter_size, c.use_adaptive_sampling); c.samples = 1; c.use_denoising = False; s.render.filter_size = .01; c.use_adaptive_sampling = False
    M = bpy.data.materials.get('prof') or bpy.data.materials.new('prof'); M.use_nodes = True; N, L = M.node_tree.nodes, M.node_tree.links; N.clear(); G = N.new('ShaderNodeNewGeometry'); S = N.new('ShaderNodeSeparateXYZ'); E = N.new('ShaderNodeEmission'); O = N.new('ShaderNodeOutputMaterial')
    L.new(G.outputs['Position'], S.inputs[0]); L.new(S.outputs[axe], E.inputs['Color']); L.new(E.outputs[0], O.inputs[0]); bpy.context.view_layer.material_override = M; d = rend(p)[..., 1]; bpy.context.view_layer.material_override = None
    c.samples, c.use_denoising, s.render.filter_size, c.use_adaptive_sampling = g; return np.clip(d, 0, maxi)
def developpe(im, ev=0.):
    """courbe douce : garde les tons moyens, arrondit les hautes lumières ; renvoie du RVB uint8"""
    x = np.maximum(im[..., ::-1], 0) * 2 ** ev; L = x @ np.array([.2126, .7152, .0722], np.float32); Lt = np.where(L < .5, L, .5 + .5 * (1 - np.exp(-(L - .5) / .5))); x = x * (Lt / np.maximum(L, 1e-5))[..., None]; x = np.where(x < .8, x, .8 + .2 * (1 - np.exp(-(x - .8) / .2)))
    return (np.clip(np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055), 0, 1) * 255 + .5).astype(np.uint8)
