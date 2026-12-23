"""Un vrai intérieur : la scène montée dans Blender (atelier, garnir) devient une maille légère, une lumière calculée (radiosité avec Embree) et un paquet pour le jeu.
Repère : x à droite vu de la rue, y vers l'intérieur, z haut ; origine = milieu de la porte, au seuil (comme src/interieurs/plans.js).
  s = Scene(); … ; c = Cuisson(cle, s) ; c.eclaire() ; c.apercu(…) ; c.ecrit(plan)          mode d'emploi : docs/equipes/interieurs.md, « Fabriquer un lieu »"""
import os, sys, json, math, time, re
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [RAC + '/tools/boutiques', RAC + '/tools/ville']
from atelier import *
import garnir as G
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
CACHE = '/home/claude/raw/eq_boutiques/objets/'; os.makedirs(CACHE, exist_ok=True)
T0 = time.time(); dit = lambda *a: print(f'{time.time() - T0:6.1f} s', *a, flush=True)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---------- maillages ----------
def brut(me):
    me.calc_loop_triangles(); nt = len(me.loop_triangles); tv, tl, tm = np.empty(nt * 3, np.int32), np.empty(nt * 3, np.int32), np.empty(nt, np.int32)
    me.loop_triangles.foreach_get('vertices', tv); me.loop_triangles.foreach_get('loops', tl); me.loop_triangles.foreach_get('material_index', tm); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
    uv = np.zeros((len(me.loops), 2), np.float32)
    if me.uv_layers: me.uv_layers.active.data.foreach_get('uv', q := np.empty(len(me.loops) * 2, np.float32)); uv = q.reshape(-1, 2)
    li = np.zeros(len(me.polygons), bool); me.polygons.foreach_get('use_smooth', li); tp = np.empty(nt, np.int32); me.loop_triangles.foreach_get('polygon_index', tp)
    return dict(P=co.reshape(-1, 3)[tv].reshape(nt, 3, 3), U=uv[tl].reshape(nt, 3, 2), M=tm, S=li[tp])
def normales(P, S, ang=42):
    """normales par coin : douces là où l'angle est faible, vives ailleurs"""
    F = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); A = np.linalg.norm(F, axis=1); f = F / np.maximum(A, 1e-12)[:, None]; N = np.repeat(f[:, None], 3, 1).copy()
    if not S.any(): return N
    nt = len(P); K = np.round(P.reshape(-1, 3) * 5000).astype(np.int64); _, v = np.unique(K, axis=0, return_inverse=True); v = v.ravel(); o = np.argsort(v, kind='stable'); vs = v[o]; deb = np.searchsorted(vs, np.arange(vs[-1] + 2)); nb = np.diff(deb); c = np.where(np.repeat(S, 3))[0]; c = c[nb[v[c]] < 60]
    r = nb[v[c]]; a = np.repeat(c, r); base = np.repeat(deb[v[c]], r); k = np.arange(len(a)) - np.repeat(np.cumsum(r) - r, r); b = o[base + k]; fa, fb = a // 3, b // 3; ok = (f[fa] * f[fb]).sum(1) > math.cos(math.radians(ang)); s = np.zeros((nt * 3, 3)); np.add.at(s, a[ok], F[fb[ok]]); q = np.linalg.norm(s, axis=1); g = q > 1e-12; N = N.reshape(-1, 3); N[g] = s[g] / q[g, None]; return N.reshape(nt, 3, 3).astype(np.float32)
_al = {}
def allege(me, cible):
    """maillage réduit à `cible` triangles (gardé sur disque pour les modèles téléchargés)"""
    me.calc_loop_triangles(); n = len(me.loop_triangles); cible = int(cible)
    if n <= cible * 1.2 or n < 40: k = (me.name_full, 0)
    else: k = (me.name_full, int(round(math.log2(cible) * 3)))
    if k in _al: return _al[k]
    f = CACHE + re.sub(r'\W+', '_', f'{k[0]}_{k[1]}') + '.npz' if 'dim' in me and k[1] else None
    if f and os.path.exists(f): z = np.load(f); d = {q: z[q] for q in z.files}
    elif not k[1]: d = brut(me)
    else:
        o = bpy.data.objects.new('allege', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 2 ** (k[1] / 3) / n; m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); d = brut(m2); bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(m2)
        if f: np.savez_compressed(f + '.tmp.npz', **d); os.replace(f + '.tmp.npz', f)
    d['N'] = normales(d['P'], d['S']); _al[k] = d; return d

# ---------- matières ----------
INDICES = [(r'wood|oak|walnut|pine|birch|plank|teak|mahog|timber|butcher|maple|cherry', ('Wood066', 1.1)), (r'fabric|cloth|linen|cotton|uphol|cushion|pillow|mattress|felt|canvas|textile|wool|bedding|blanket|duvet', ('Fabric036', .4)), (r'leather', ('Leather009', .4))]
def lum709(c): return float(np.dot(c, [.2126, .7152, .0722]))
def decode(M):
    """matériau Blender -> { tex, t, c (facteur linéaire), r, rt (rugosité de la photo), m, e (émission), verre, img, objet }"""
    if M is None: return dict(tex=None, t=1, c=[.6] * 3, r=.6, rt=False, m=0, e=[0, 0, 0], verre=0, img=None, objet=False, rel=1, moy=[1, 1, 1])
    if 'ly' in M:
        q = json.loads(M['ly']); c, tex = q['c'], q['tex']; f = np.array(c); moy = [1, 1, 1]
        if tex: moy = [float(v) for v in moyenne(tex)]; f = np.array(c) if q['brut'] or (q['blanc'] and not q['objet']) else filtre(np.array(c), tex)
        return dict(tex=tex, t=q['t'], c=[float(v) for v in f], r=min(q['r'], .25) if q['vernis'] and q['r'] > .25 else q['r'], rt=bool(tex and q['r'] == .6), m=q['m'], e=[v * q['emet'] for v in c], verre=q['verre'], img=q['img'], objet=q['objet'], rel=q['rel'], moy=moy)
    b = next((n for n in M.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if M.node_tree else None
    if not b: return dict(tex=None, t=1, c=[.6] * 3, r=.6, rt=False, m=0, e=[0, 0, 0], verre=0, img=None, objet=False, rel=1, moy=[1, 1, 1])
    g = lambda n, d=0: b.inputs[n].default_value if n in b.inputs else d; c = [float(v) for v in g('Base Color')[:3]]; im = None
    if b.inputs['Base Color'].is_linked:
        n = b.inputs['Base Color'].links[0].from_node; k = 0
        while n.type != 'TEX_IMAGE' and k < 6 and any(i.is_linked for i in n.inputs): n = next(i for i in n.inputs if i.is_linked).links[0].from_node; k += 1
        if n.type == 'TEX_IMAGE' and n.image: im = n.image
        if im and n.projection == 'BOX': # motif répété dans l'espace (nappes) : rangé avec les matières
            k = 'Motif' + re.sub(r'\W', '', im.name.split('.')[0]).capitalize(); f = f'{TMP}{k}_Color.jpg'; mp = n.inputs[0].links[0].from_node if n.inputs[0].is_linked else None; ec = mp.inputs['Scale'].default_value[0] if mp and mp.type == 'MAPPING' else 1
            if not os.path.exists(f): a = pixels(im)[::-1]; cv2.imwrite(f, (np.clip(a, 0, 1)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
            return dict(tex=k, t=1 / ec, c=[1., 1., 1.], r=float(g('Roughness', .9)), rt=False, m=0, e=[0, 0, 0], verre=0, img=None, objet=False, rel=1, moy=[float(x) for x in moyenne(k)])
    tex, t, f = None, 1, c; nom = M.name.lower(); me = float(g('Metallic')); v = float(g('Transmission Weight')); a = float(g('Alpha', 1)); e = [float(x) * float(g('Emission Strength')) for x in g('Emission Color')[:3]]
    if not im and me < .3 and v < .3:
        for mo, (tx, tt) in INDICES:
            if re.search(mo, nom): tex, t = tx, tt; f = [float(x) for x in filtre(np.array(c), tex)]; break
    return dict(tex=tex, t=t, c=f, r=float(g('Roughness', .5)), rt=False, m=me, e=e if max(e) > .01 else [0, 0, 0], verre=max(v, 1 - a if a < .9 else 0), img=None, bimg=im, objet=False, rel=1, moy=[float(x) for x in moyenne(tex)] if tex else [1, 1, 1])
def pixels(im):
    w, h = im.size; a = np.empty(w * h * im.channels, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, im.channels)[..., :3]

class Soupe:
    """tous les triangles de la scène, en mètres dans le repère du lieu"""
    def __init__(s, qualite=1., garde=lambda o: True):
        L = {k: [] for k in 'P N U M T O'.split()}; s.mats, s.objets, ind = [], [], {}; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); px = {}
        for o in list(bpy.context.scene.objects):
            if o.type not in ('MESH', 'CURVE') or not garde(o): continue
            me = o.data if o.type == 'MESH' else bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            if not len(me.polygons): continue
            W = np.array(o.matrix_world, np.float64); ech = np.linalg.norm(W[:3, :3], axis=0); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); dg_ = float(np.linalg.norm((v.max(0) - v.min(0)) * ech)); q = o.get('qualite', 1.)
            d = allege(me, max(24, qualite * q * 900 * dg_ ** 1.05)); P = d['P'] @ W[:3, :3].T + W[:3, 3]; Ni = np.linalg.inv(W[:3, :3]); N = unit(d['N'] @ Ni)
            if np.linalg.det(W[:3, :3]) < 0: P, N = P[:, ::-1], N[:, ::-1]
            M = np.empty(len(P), np.int32); T = np.ones((len(P), 3), np.float32); U = np.zeros((len(P), 3, 2), np.float32); oc = np.array(o.color[:3])
            for k, m in enumerate(me.materials if len(me.materials) else [None]):
                if m is not None and m.name not in ind or m is None and '' not in ind: ind[m.name if m else ''] = len(s.mats); s.mats.append(decode(m) | dict(nom=m.name if m else ''))
                i = ind[m.name if m else '']; D = s.mats[i]; g = np.minimum(d['M'], max(0, len(me.materials) - 1)) == k; M[g] = i
                if D['objet']: T[g] = oc / (np.maximum(D['moy'], .05) if D['tex'] else 1) if D['tex'] else oc; D['c'] = [1., 1., 1.]
                if D.get('bimg') is not None and g.any(): # photo du modèle : une couleur par triangle
                    im = px.setdefault(D['bimg'].name, None); im = pixels(D['bimg']) if im is None else im; px[D['bimg'].name] = im; h, w = im.shape[:2]; uv = d['U'][g].mean(1); c = im[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)]; T[g] = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) if D['bimg'].colorspace_settings.name != 'sRGB' else c; D['c'] = [1., 1., 1.]
                if D['img']: U[g] = d['U'][g]
                elif D['tex']: # projection en boîte dans le repère de l'objet, comme dans atelier.mat
                    p = d['P'][g] * ech; n = np.abs(d['N'][g].mean(1)); a = n.argmax(1); u = np.where((a == 0)[:, None], p[..., 1], p[..., 0]); w = np.where((a == 2)[:, None], p[..., 1], p[..., 2]); U[g] = np.stack([u, w], -1) / D['t']
            L['P'].append(P); L['N'].append(N); L['U'].append(U); L['M'].append(M); L['T'].append(T); L['O'].append(np.full(len(P), len(s.objets), np.int32)); a, b = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0); s.objets.append(dict(nom=o.name, me=me.name, a=a, b=b, W=W, v=(v.min(0), v.max(0)), tri=len(P), props={k: o[k] for k in o.keys() if isinstance(o[k], (str, int, float))}))
        for k in L: setattr(s, k, np.concatenate(L[k]).astype(np.int32 if k in 'MO' else np.float32))
        F = np.cross(s.P[:, 1] - s.P[:, 0], s.P[:, 2] - s.P[:, 0]); s.A = np.linalg.norm(F, axis=1) / 2; ok = s.A > 1e-7
        for k in 'P N U M T O A'.split(): setattr(s, k, getattr(s, k)[ok])
        s.F = unit(F[ok]).astype(np.float32); s.lampes = [lampe_de(o) for o in bpy.context.scene.objects if o.type == 'LIGHT']; dit(len(s.objets), 'objets', len(s.P), 'triangles', len(s.mats), 'matières', len(s.lampes), 'lampes')
def lampe_de(o):
    d, W = o.data, np.array(o.matrix_world); c = np.array(d.color[:]) * d.energy; g = o.get('groupe') or ('jour' if W[1, 3] < -.02 else 'lampes'); q = dict(type=d.type, p=W[:3, 3].copy(), c=c, g=g, dir=-W[:3, 2] / np.linalg.norm(W[:3, 2]), ax=W[:3, 0], ay=W[:3, 1])
    if d.type == 'AREA': q.update(l=(d.size, d.size_y if d.shape == 'RECTANGLE' else d.size))
    else: q.update(r=max(d.shadow_soft_size, .015))
    if d.type == 'SPOT': q.update(cos=math.cos(d.spot_size / 2), doux=d.spot_blend)
    if d.type == 'SUN': q.update(c=np.array(d.color[:]) * d.energy, angle=max(d.angle, .006))
    return q

# ---------- lumière ----------
RNG = np.random.default_rng(5)
def base_de(N):
    """repère orthonormé (t, b) autour de chaque normale"""
    h = np.where(np.abs(N[:, 2:3]) < .9, np.array([[0., 0., 1.]]), np.array([[1., 0., 0.]])); t = unit(np.cross(h, N)); return t, np.cross(N, t)
def hemisphere(N, k, rng=RNG):
    """k directions en cosinus par normale (tirage stratifié tourné) -> (n, k, 3)"""
    n = len(N); i = np.arange(k) + .5; u = ((i / k)[None] + rng.random((n, 1))) % 1; a = (i * 2.399963)[None] + rng.random((n, 1)) * 6.2832; r = np.sqrt(u); t, b = base_de(N); return ((r * np.cos(a))[..., None] * t[:, None] + (r * np.sin(a))[..., None] * b[:, None] + np.sqrt(1 - u)[..., None] * N[:, None]).astype(np.float32)
class Cuisson:
    """fenetres : [(coin, bord a, bord b)] ; ciel(d) -> luminance du dehors dans la direction d (n, 3) ; rayons : qualité du recueil"""
    def __init__(s, cle, S, dens=30, cote=1024, fenetres=(), ciel=None, rayons=96, maxi_dens=60):
        s.cle, s.S, s.cote, s.fen, s.ciel, s.k = cle, S, cote, fenetres, ciel, rayons; opaque = np.array([m['verre'] < .3 for m in S.mats])[S.M]; s.ip = np.where(opaque)[0]
        s.sc = rtcs.EmbreeScene(); TriangleMesh(s.sc, S.P[s.ip]); s.alb = s.albedo(); s.cartes(dens); s.points()
    def tire(s, o, d, dist=None, quoi='INTERSECT', out=False, lot=400000):
        R = []; o, d = o.astype(np.float32), d.astype(np.float32)
        for i in range(0, len(o), lot):
            kw = {} if dist is None else dict(dists=dist[i:i + lot].astype(np.float32)); r = s.sc.run(o[i:i + lot], d[i:i + lot], query=quoi, **kw, **(dict(output=1) if out else {})); R.append((r['primID'], r['tfar'], r['u'], r['v']) if out else r)
        return tuple(np.concatenate(q) for q in zip(*R)) if out else np.concatenate(R)
    def albedo(s):
        S = s.S; c = np.zeros((len(S.mats), 3), np.float32)
        for i, m in enumerate(S.mats): moy = np.array(m['moy']) if m['tex'] else np.ones(3); c[i] = np.array(m['c']) * moy * (.75 if m['m'] > .5 else 1); c[i] = moyenne_img(m['img']) if m['img'] else c[i]
        a = c[S.M] * np.where(np.array([m['tex'] is not None and m['objet'] for m in S.mats])[S.M][:, None], S.T, S.T); return np.clip(a, 0, .88)
    def cartes(s, dens):
        """facettes planes assez grandes -> rectangles d'une image de lumière"""
        S = s.S; plat = np.einsum('tcd,td->tc', S.N, S.F).min(1) > .9995; ver = np.array([m['verre'] >= .3 for m in S.mats])[S.M]; d = np.einsum('td,td->t', S.P.mean(1), S.F); K = np.concatenate([S.O[:, None], S.M[:, None], np.round(S.F * 50), np.round(d * 100)[:, None]], 1).astype(np.int64); _, g = np.unique(K, axis=0, return_inverse=True); g = g.ravel(); ai = np.bincount(g, S.A); bon = (ai[g] > .045) & plat & ~ver; s.carte = np.full(len(S.P), -1, np.int32); C = []; o = np.argsort(g, kind='stable'); o = o[bon[o]]; lim = np.flatnonzero(np.diff(g[o])) + 1
        for T in np.split(o, lim):
            if not len(T): continue
            n = S.F[T[0]].astype(np.float64); W = S.objets[S.O[T[0]]]['W'][:3, :3]; W = W / np.linalg.norm(W, axis=0); k = np.argmin(np.abs(n @ W)); e1 = W[:, k] - n * (n @ W[:, k]); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1); P = S.P[T].reshape(-1, 3); a, b = P @ e1, P @ e2; w, h = np.ptp(a), np.ptp(b)
            if w < .02 or h < .02 or S.A[T].sum() < .22 * w * h: continue
            s.carte[T] = len(C); C.append(dict(T=T, n=n, e1=e1, e2=e2, a0=a.min(), b0=b.min(), w=w, h=h, d=float(P[0] @ n)))
        s.C = C
        while True: # rangement par étagères
            for c in C: c['nx'], c['ny'] = max(2, int(math.ceil(c['w'] * dens)) + 1), max(2, int(math.ceil(c['h'] * dens)) + 1); c['nx'], c['ny'] = min(c['nx'], s.cote - 2), min(c['ny'], s.cote - 2)
            x = y = lig = 0; ok = True
            for c in sorted(C, key=lambda c: (-min(c['nx'], c['ny']) if c['nx'] < c['ny'] else -c['ny'])):
                c['tour'] = c['ny'] > c['nx']; l, h = (c['ny'], c['nx']) if c['tour'] else (c['nx'], c['ny'])
                if x + l + 2 > s.cote: x = 0; y += lig; lig = 0
                if y + h + 2 > s.cote: ok = False; break
                c['x'], c['y'] = x + 1, y + 1; x += l + 2; lig = max(lig, h + 2)
            if ok: break
            dens *= .94
        s.dens = dens; s.haut_lm = y + lig; uv = np.full((len(S.P), 3, 2), -1., np.float32)
        for c in C:
            P = S.P[c['T']]; u = ((P @ c['e1']) - c['a0']) / c['w'] * (c['nx'] - 1); v = ((P @ c['e2']) - c['b0']) / c['h'] * (c['ny'] - 1); u, v = (v, u) if c['tour'] else (u, v); uv[c['T']] = np.stack([c['x'] + .5 + u, c['y'] + .5 + v], -1)
        s.uvlm = uv; dit(len(C), 'plages planes,', int((s.carte < 0).sum()), 'triangles éclairés par sommet, densité', round(dens, 1), 'par mètre, image', s.cote, 'x', s.haut_lm)
    def grille(s, c, nx, ny, e=.009):
        a = np.clip(np.linspace(0, c['w'], nx), min(e, c['w'] / 4), c['w'] - min(e, c['w'] / 4)); b = np.clip(np.linspace(0, c['h'], ny), min(e, c['h'] / 4), c['h'] - min(e, c['h'] / 4)); B, A = np.meshgrid(b, a, indexing='ij'); return (c['n'] * c['d'] + (A.ravel()[:, None] + c['a0']) * c['e1'] + (B.ravel()[:, None] + c['b0']) * c['e2']).astype(np.float32)
    def points(s):
        S = s.S; F, G, nf, ng = [], [], 0, 0
        for c in s.C:
            q = s.grille(c, c['nx'], c['ny']); c['f'] = nf; nf += len(q); F.append((q, np.repeat(c['n'][None], len(q), 0))); c['gx'], c['gy'] = max(2, int(math.ceil(c['w'] * 8)) + 1), max(2, int(math.ceil(c['h'] * 8)) + 1); q = s.grille(c, c['gx'], c['gy'], .02); c['g'] = ng; ng += len(q); G.append((q, np.repeat(c['n'][None], len(q), 0)))
        cat = lambda L, i: np.concatenate([q[i] for q in L]).astype(np.float32) if L else np.zeros((0, 3), np.float32); s.Pf, s.Nf, s.Pg, s.Ng = cat(F, 0), cat(F, 1), cat(G, 0), cat(G, 1)
        t = np.where(s.carte < 0)[0]; P, N = S.P[t].reshape(-1, 3), S.N[t].reshape(-1, 3); K = np.concatenate([np.round(P * 500), np.round(N * 8)], 1).astype(np.int64); _, i, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); s.tv, s.iv = t, inv; ce = np.repeat(S.P[t].mean(1), 3, 0); w = np.repeat(S.A[t], 3); m = np.stack([np.bincount(inv, ce[:, k] * w) for k in range(3)], 1) / np.maximum(np.bincount(inv, w), 1e-12)[:, None]; s.Nv = unit(N[i]); s.Pv = (P[i] + .22 * (m - P[i]) + s.Nv * .006).astype(np.float32); dit('points :', len(s.Pf), 'fins,', len(s.Pg), 'de recueil,', len(s.Pv), 'sommets')
    def surfels(s, pas=.2):
        """facettes de radiosité : une par case de 20 cm et par orientation"""
        S = s.S; op = s.ip; n = np.maximum(1, np.ceil(S.A[op] * 90)).astype(int); t = np.repeat(op, n); u = RNG.random((len(t), 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; P = S.P[t]; p = P[:, 0] + (P[:, 1] - P[:, 0]) * u[:, :1] + (P[:, 2] - P[:, 0]) * u[:, 1:]; o = RNG.permutation(len(t)); p, t = p[o], t[o]; s.pas = pas; s.mini = S.P.reshape(-1, 3).min(0) - 1; k = s.clef(p, S.F[t]); s.K, i, inv = np.unique(k, return_index=True, return_inverse=True); inv = inv.ravel(); s.Ps, s.Ns = p[i] + S.F[t[i]] * .004, S.F[t[i]]; nb = np.bincount(inv); s.As = np.stack([np.bincount(inv, s.alb[t, c]) for c in range(3)], 1) / nb[:, None]; from scipy.spatial import cKDTree; s.arbre = cKDTree(s.Ps + s.Ns * .1); dit(len(s.K), 'surfels')
    def clef(s, p, n): q = np.floor((p - s.mini) / s.pas).astype(np.int64); a = np.abs(n).argmax(1); return ((q[:, 0] * 2048 + q[:, 1]) * 2048 + q[:, 2]) * 6 + a * 2 + (np.take_along_axis(n, a[:, None], 1)[:, 0] > 0)
    def cherche(s, p, n):
        k = s.clef(p, n); i = np.searchsorted(s.K, k); i = np.minimum(i, len(s.K) - 1); rate = s.K[i] != k
        if rate.any(): i[rate] = s.arbre.query(p[rate] + n[rate] * .1, workers=1)[1]
        return i.astype(np.int32)
    def recueil(s, P, N, k):
        """indices des surfels vus par k rayons ; -1 : dehors ; et part de rayons qui touchent l'envers d'une face (point enterré)"""
        I, env = np.empty((len(P), k), np.int32), np.zeros(len(P), np.float32)
        for a in range(0, len(P), 4000):
            p, n = P[a:a + 4000], N[a:a + 4000]; d = hemisphere(n, k); o = np.repeat(p + n * .003, k, 0); D = d.reshape(-1, 3); pr, t, _, _ = s.tire(o, D, out=True); h = pr >= 0; T = s.ip[np.maximum(pr, 0)]; f = s.S.F[T]; dos = (f * D).sum(1) > 0; q = np.full(len(o), -1, np.int32); g = h & ~dos; q[g] = s.cherche(o[g] + D[g] * t[g, None], f[g]); I[a:a + 4000] = q.reshape(-1, k); env[a:a + 4000] = (h & dos & (t < .8)).reshape(-1, k).mean(1)
        return I, env
    def direct(s, P, N, groupe, ech=6):
        """éclairement direct d'un groupe de lampes, en « feuille blanche » (E / pi)"""
        E = np.zeros((len(P), 3), np.float32); o0 = P + N * .004
        for q in s.S.lampes:
            if q['g'] != groupe: continue
            if q['type'] == 'SUN':
                c = N @ -q['dir']; i = np.where(c > .001)[0]; t, b = base_de(-q['dir'][None])
                if not len(i): continue
                v = np.zeros(len(i), np.float32); nk = max(4, ech)
                for k in range(nk): r = q['angle'] * math.sqrt((k + .5) / nk); a = k * 2.4 + RNG.random(len(i)) * .8; d = unit(-q['dir'] + (r * np.cos(a))[:, None] * t + (r * np.sin(a))[:, None] * b); v += s.tire(o0[i], d, quoi='OCCLUDED') < 0
                E[i] += (c[i] * v / nk)[:, None] * q['c']; continue
            v = q['p'] - P; d2 = (v * v).sum(1); I = q['c'].max() / (4 * math.pi ** 2 if q['type'] != 'AREA' else math.pi ** 2); i = np.where(I / np.maximum(d2, .01) > 6e-4)[0]
            if not len(i): continue
            nk = ech if q['type'] == 'AREA' else max(2, ech // 2)
            for k in range(nk):
                if q['type'] == 'AREA': u = ((k % 3 + RNG.random(len(i))) / 3 - .5) if nk >= 6 else RNG.random(len(i)) - .5; w = ((k // 3 + RNG.random(len(i))) / math.ceil(nk / 3) - .5) if nk >= 6 else RNG.random(len(i)) - .5; L = q['p'] + (u * q['l'][0])[:, None] * q['ax'] + (w * q['l'][1])[:, None] * q['ay']
                else: L = q['p'] + unit(RNG.standard_normal((len(i), 3))) * q['r']
                v = L - o0[i]; d = np.linalg.norm(v, axis=1); v /= np.maximum(d, 1e-6)[:, None]; c = (v * N[i]).sum(1); g = c > .001; f = np.zeros(len(i), np.float32); cl = -(v @ q['dir'])
                if q['type'] == 'AREA': f = np.maximum(cl, 0) * c / np.maximum(d * d, .02) / math.pi ** 2
                else: f = c / np.maximum(d * d, .004) / (4 * math.pi ** 2)
                if q['type'] == 'SPOT': x = np.clip((cl - q['cos']) / max(1e-3, (1 - q['cos']) * q['doux']), 0, 1); f = f * x * x * (3 - 2 * x)
                g &= f > 1e-6; j = np.where(g)[0]
                if len(j): libre = s.tire(o0[i[j]], v[j], np.maximum(d[j] - .012, .001), 'OCCLUDED') < 0; E[i[j[libre]]] += (f[j[libre], None] * q['c'] / nk).astype(np.float32)
        if groupe == 'jour' and s.fen:
            for (c0, a, b) in s.fen:
                c0, a, b = (np.array(v, np.float64) for v in (c0, a, b)); n = np.cross(a, b); ar = np.linalg.norm(n); n /= ar; r = N @ n; av = ((P - c0) @ n) > .003; i = np.where(av)[0]; nk = ech * 2
                for k in range(nk):
                    u, w = (k % 3 + RNG.random(len(i))) / 3, (k // 3 + RNG.random(len(i))) / math.ceil(nk / 3); L = c0 + u[:, None] * a + w[:, None] * b; v = L - o0[i]; d = np.linalg.norm(v, axis=1); v /= np.maximum(d, 1e-6)[:, None]; c = (v * N[i]).sum(1); cl = -(v @ n); g = np.where((c > .001) & (cl > .001))[0]
                    if len(g): li = s.tire(o0[i[g]], v[g], d[g] + .02, 'OCCLUDED') < 0; g = g[li]; E[i[g]] += (s.ciel(v[g]) * (c[g] * cl[g] * ar / np.maximum(d[g] ** 2, .03) / math.pi / nk)[:, None]).astype(np.float32)
        return E
    def eclaire(s, rebonds=4, cibles=None, sols=None):
        """cibles : lumière voulue à hauteur de poitrine (feuille blanche), par groupe ; pour le soleil (rebonds, tache au sol). Un appareil photo ferait pareil : il compresse l'écart entre la tache de soleil et la pièce."""
        s.cibles = {'jour': .24, 'lampes': .27, 'soleil': (.16, 1.9)} | (cibles or {}); s.surfels(); Is, _ = s.recueil(s.Ps, s.Ns, 64); dit('rebonds'); s.Ig, eg = s.recueil(s.Pg, s.Ng, s.k); s.Iv, ev = s.recueil(s.Pv, s.Nv, max(40, s.k // 2)); dit('recueil fini'); s.groupes = sorted({q['g'] for q in s.S.lampes} | ({'jour'} if s.fen else set()), key=lambda g: ['jour', 'lampes', 'soleil'].index(g)); s.lm, s.lv, s.ls = {}, {}, {}; from scipy.ndimage import gaussian_filter
        pris = lambda B, I: np.where((I >= 0)[..., None], B[np.maximum(I, 0)], 0).mean(1)
        for g in s.groupes:
            d = s.direct(s.Ps, s.Ns, g, 6); e = d.copy()
            for _ in range(rebonds): e = d + pris(s.As * e, Is)
            gd = gi = 1.
            if sols is not False: # gain du groupe
                X = s.Ps[:, :2]; m = (s.Ps[:, 2] > .02) & (s.Ps[:, 2] < 2.6) & (np.abs(s.Ns[:, 2]) < .5); a, b = np.percentile(s.Ps[m], 6, 0), np.percentile(s.Ps[m], 94, 0); u = RNG.random((160, 3)); Pa = (a + (b - a) * u); Pa[:, 2] = 1.35; six = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], np.float32)
                if not hasattr(s, 'Ia'): s.Pa = np.repeat(Pa, 6, 0).astype(np.float32); s.Na = np.tile(six, (160, 1)); s.Ia, en = s.recueil(s.Pa, s.Na, 48); s.va = en < .3
                ia = pris((s.As * e).astype(np.float32), s.Ia)[s.va]; da = s.direct(s.Pa, s.Na, g, 6)[s.va] if g != 'soleil' else 0; moy = float((ia + da).mean() @ np.ones(1)) if np.ndim((ia + da).mean()) else float((ia + da).mean()); ci = s.cibles[g]; gi = gd = (ci[0] if g == 'soleil' else ci) / max(moy, 1e-6)
                if g == 'soleil': gd = ci[1] / max(q['c'].max() for q in s.S.lampes if q['g'] == g)
                dit(g, 'gains', round(gd, 2), round(gi, 2)); e = d * gd + (e - d) * gi
            B = (s.As * e).astype(np.float32) if g != 'soleil' else (s.As * (d * gi + (e - d * gd))).astype(np.float32); s.ls[g] = e; s.B = getattr(s, 'B', {}); s.gd = getattr(s, 'gd', {}); s.B[g], s.gd[g] = B, gd; ig = pris(B, s.Ig); iv = pris(B, s.Iv); df = s.direct(s.Pf, s.Nf, g, 6) * gd; dv = s.direct(s.Pv, s.Nv, g, 6) * gd; im = np.zeros((s.cote, s.cote, 3), np.float32)
            for c in s.C:
                n = c['gx'] * c['gy']; q = ig[c['g']:c['g'] + n].reshape(c['gy'], c['gx'], 3); w = (eg[c['g']:c['g'] + n] < .5).astype(np.float32).reshape(c['gy'], c['gx']); 
                if w.min() < 1 and w.max() > 0:
                    a, b = q * w[..., None], w.copy(); f, m = q, w > 0
                    for sg in (1.2, 3, 8): ww = gaussian_filter(b, sg); fl = np.stack([gaussian_filter(a[..., k], sg) for k in range(3)], -1) / np.maximum(ww, 1e-6)[..., None]; nv = ~m & (ww > 1e-3); f = np.where(nv[..., None], fl, f); m = m | nv
                    q = f
                q = np.stack([gaussian_filter(q[..., k], .75, mode='nearest') for k in range(3)], -1); q = cv2.resize(q.astype(np.float32), (c['nx'], c['ny']), interpolation=cv2.INTER_LINEAR) if min(c['gx'], c['gy']) > 1 else np.broadcast_to(q.mean((0, 1)), (c['ny'], c['nx'], 3)); D = df[c['f']:c['f'] + c['nx'] * c['ny']].reshape(c['ny'], c['nx'], 3); D = cv2.GaussianBlur(D, (0, 0), .6) if g != 'soleil' and min(D.shape[:2]) > 3 else D; q = q + D; q = q.transpose(1, 0, 2) if c['tour'] else q; h, l = q.shape[:2]; im[c['y'] - 1:c['y'] + h + 1, c['x'] - 1:c['x'] + l + 1] = np.pad(q, ((1, 1), (1, 1), (0, 0)), 'edge')
            v = iv + dv; mort = ev > .5
            if mort.any() and (~mort).any(): from scipy.spatial import cKDTree; v[mort] = v[~mort][cKDTree(s.Pv[~mort]).query(s.Pv[mort], workers=1)[1]] * .7
            s.lm[g], s.lv[g] = im, v; dit(g, 'moyenne', round(float(e.mean()), 4))
        s.enterre = ev > .92
        return s
    # ---------- ce qu'on voit ----------
    def tri_sommet(s):
        if not hasattr(s, 'tk'): s.tk = np.full(len(s.S.P), -1, np.int64); s.tk[s.tv] = np.arange(len(s.tv))
        return s.tk
    def lumiere(s, T, u, v, poids):
        """lumière (feuille blanche) au point (u, v) des triangles T, groupes pondérés"""
        w = np.stack([1 - u - v, u, v], 1).astype(np.float32); R = np.zeros((len(T), 3), np.float32); k = s.tri_sommet()[T]; g = np.where(k >= 0)[0]; h = np.where(k < 0)[0]
        if len(g): iv = s.iv.reshape(-1, 3)[k[g]]; R[g] = sum(p * np.einsum('nij,ni->nj', s.lv[n][iv], w[g]) for n, p in poids.items() if n in s.lv)
        if len(h):
            q = np.einsum('nij,ni->nj', s.uvlm[T[h]], w[h]) - .5; x, y = np.clip(q[:, 0], 0, s.cote - 1.001), np.clip(q[:, 1], 0, s.cote - 1.001); a, b = x.astype(int), y.astype(int); fx, fy = (x - a)[:, None], (y - b)[:, None]
            for n, p in poids.items():
                if n in s.lm: L = s.lm[n]; R[h] += p * ((L[b, a] * (1 - fx) + L[b, np.minimum(a + 1, s.cote - 1)] * fx) * (1 - fy) + (L[np.minimum(b + 1, s.cote - 1), a] * (1 - fx) + L[np.minimum(b + 1, s.cote - 1), np.minimum(a + 1, s.cote - 1)] * fx) * fy)
        return R
    def teinte(s, T, u, v):
        S = s.S; w = np.stack([1 - u - v, u, v], 1).astype(np.float32); uv = np.einsum('nij,ni->nj', S.U[T], w); m = S.M[T]; c = np.zeros((len(T), 3), np.float32); e = np.zeros((len(T), 3), np.float32); r = np.zeros(len(T), np.float32); me = np.zeros(len(T), np.float32)
        for i in np.unique(m):
            g = m == i; D = S.mats[i]; k = np.array(D['c'], np.float32) * S.T[T[g]]
            if D['tex'] or D['img']: im = image_lin(D['tex'] or D['img'], bool(D['tex'])); h, l = im.shape[:2]; a = uv[g]; k = k * im[np.clip(((1 - a[:, 1]) % 1 * h).astype(int), 0, h - 1), np.clip((a[:, 0] % 1 * l).astype(int), 0, l - 1)]
            c[g] = k; e[g] = np.array(D['e']) * (k if D['img'] else 1); r[g] = D['r'] if not D['rt'] else .5; me[g] = D['m']
        return c, e, r, me
    def couleur(s, T, u, v, poids, brut_e=1.): c, e, r, m = s.teinte(T, u, v); return c * s.lumiere(T, u, v, poids) * np.where(m > .5, .55, 1)[:, None] + e * brut_e
    def dehors_m(s):
        if not hasattr(s, '_dm'): s._dm = np.array([m['nom'].startswith('dehors') for m in s.S.mats])
        return s._dm
    def dehors(s, d): return s.ciel(d) if s.ciel else np.full((len(d), 3), .55, np.float32) * np.array([.92, .97, 1.05])
    def vu(s, O, D, poids):
        """couleur linéaire et distance au bout de chaque rayon, reflets d'un rebond compris"""
        O, D = O.astype(np.float32), D.astype(np.float32); pr, tt, u, v = s.tire(O, D, out=True); im = np.zeros((len(D), 3), np.float32); g = pr >= 0
        if (~g).any(): im[~g] = s.dehors(D[~g])
        T = s.ip[pr[g]]; c, e, r, m = s.teinte(T, u[g], v[g]); e = e * np.where(s.dehors_m()[s.S.M[T]], poids.get('jour', 0), 1)[:, None]; L = s.lumiere(T, u[g], v[g], poids); q = c * L * np.where(m > .5, .25, 1)[:, None] + e; Dg, Og, tg = D[g], O[g], tt[g]
        N = unit(np.einsum('nij,ni->nj', s.S.N[T], np.stack([1 - u[g] - v[g], u[g], v[g]], 1))); N = np.where(((N * Dg).sum(1) > 0)[:, None], -N, N); i = np.where((r < .5) | (m > .5))[0]
        if len(i): # un reflet
            n, d = N[i], Dg[i]; c0 = -(n * d).sum(1); R = d + 2 * c0[:, None] * n; ro = np.maximum(r[i], .03); R = unit(R + RNG.standard_normal(R.shape) * (ro ** 2 * .55)[:, None]); P = Og[i] + d * tg[i, None] + n * .004; p2, _, u2, v2 = s.tire(P, R, out=True); h2 = p2 >= 0; co = np.zeros((len(i), 3), np.float32); co[h2] = np.minimum(s.couleur(s.ip[p2[h2]], u2[h2], v2[h2], poids), 6)
            if (~h2).any(): co[~h2] = s.dehors(R[~h2])
            F0 = np.where((m[i] > .5)[:, None], np.minimum(c[i], 1), .04); F = F0 + (np.maximum(1 - ro, F0.max(1))[:, None] - F0) * ((1 - np.clip(c0, 0, 1)) ** 5)[:, None]; q[i] = q[i] * (1 - F * (m[i] < .5)[:, None]) + co * F
        im[g] = q; return im, np.where(g, tt, 1e9)
    def apercu(s, p, de, vers, fov=62, w=960, h=540, poids=None, expo=None, ss=1):
        """image de contrôle, sans navigateur : même géométrie, même lumière"""
        poids = poids or {g: 1. for g in s.groupes}; de, vers = np.array(de, np.float64), np.array(vers, np.float64); f = unit(vers - de); dr = unit(np.cross(f, [0, 0, 1.])); up = np.cross(dr, f); t = math.tan(math.radians(fov) / 2); acc = np.zeros((h * w, 3), np.float32)
        for k in range(ss * ss): ox, oy = ((k % ss) + .5) / ss, ((k // ss) + .5) / ss; X, Y = np.meshgrid((np.arange(w) + ox) / w * 2 - 1, 1 - (np.arange(h) + oy) / h * 2); D = unit(f + (X.ravel() * t * w / h)[:, None] * dr + (Y.ravel() * t)[:, None] * up); acc += s.vu(np.broadcast_to(de, D.shape), D, poids)[0]
        im = (acc / (ss * ss)).reshape(h, w, 3); lu = im @ np.array([.2126, .7152, .0722], np.float32); ex = expo or .19 / max(1e-4, float(np.exp(np.log(lu + 1e-3).mean()))); x = im * ex; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); x = np.clip(x, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055); cv2.imwrite(p, (x[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90]); dit('image', p, 'exposition', round(ex, 2)); return ex
    def sonde(s, c, g, w=256):
        """panorama de la pièce vu de c, pour les reflets : longitude en x (0 = -z three), latitude en y"""
        h = w // 2; ss = 2; X, Y = np.meshgrid((np.arange(w * ss) + .5) / (w * ss), (np.arange(h * ss) + .5) / (h * ss)); a, b = X.ravel() * 2 * math.pi, Y.ravel() * math.pi; D = np.stack([np.sin(b) * np.sin(a), np.sin(b) * np.cos(a), np.cos(b)], 1).astype(np.float32); O = np.broadcast_to(np.array(c, np.float32), D.shape); pr, _, u, v = s.tire(O, D, out=True); im = np.zeros((len(D), 3), np.float32); k = pr >= 0; im[k] = np.minimum(s.couleur(s.ip[pr[k]], u[k], v[k], {g: 1.}, 1. if g == 'lampes' else 0.), 8)
        if (~k).any(): im[~k] = s.dehors(D[~k]) if g == 'jour' else 0
        return cv2.resize(im.reshape(h * ss, w * ss, 3), (w, h), interpolation=cv2.INTER_AREA)
_il = {}
def image_lin(k, tex):
    if k not in _il:
        im = (acg.carte(k, 'Color') if tex else cv2.imread(k))[..., ::-1]; im = cv2.resize(im, (512, 512), interpolation=cv2.INTER_AREA) if tex else im; im = im.astype(np.float32) / 255; _il[k] = np.where(im <= .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4).astype(np.float32)
    return _il[k]
def moyenne_img(p): return image_lin(p, False).mean((0, 1))
