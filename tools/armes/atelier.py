"""Aperçu, dépliage, cuisson (occlusion, arêtes usées, creux) et sortie .glb d'une arme construite par modeles.py."""
import bpy, math, os, json, struct, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import MATS, _lie
BRUT = '/home/claude/raw/eq_armes/atelier/'
APER = {'bruni': ((.035, .038, .044), 1, .34), 'acier': ((.52, .51, .49), 1, .30), 'poly': ((.018, .018, .019), 0, .62), 'lisse': ((.026, .026, .028), 0, .45), 'gomme': ((.014, .014, .015), 0, .85), 'bois': ((.19, .075, .028), 0, .36), 'laiton': ((.78, .50, .20), 1, .26), 'alu': ((.10, .105, .11), .8, .42), 'peint': ((.16, .17, .12), 0, .50), 'cuir': ((.05, .032, .022), 0, .66), 'optique': ((.02, .01, .05), .3, .04), 'lueur': ((.9, .12, .04), 0, .4), 'tissu': ((.52, .46, .36), 0, .95), 'verre': ((.03, .10, .05), 0, .06), 'papier': ((.72, .66, .52), 0, .85), 'marque': ((.62, .62, .60), 0, .6)}

def maille_unique(R, nom='tout'):
    """Fusionne les pièces dans un seul maillage soudé, faces dans le même ordre que R. Renvoie (objet, matières)."""
    V, F, MA, n = [], [], [], 0
    for r in R.values():
        q, inv = np.unique(np.round(r['P'] / 4e-6).astype(np.int64), axis=0, return_inverse=True); inv = inv.reshape(-1); p = np.zeros((len(q), 3)); p[inv] = r['P']; V.append(p); F.append(inv[r['F']] + n); MA.append(r['mat']); n += len(q)
    V, F, MA = np.concatenate(V), np.concatenate(F), np.concatenate(MA); me = bpy.data.meshes.new(nom); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, len(F) * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(F), 3, np.int32)); me.update(calc_edges=True); return _lie(me, nom), MA
def _mat(nom, teinte=None):
    c, m, r = APER[nom]; c = teinte or c; k = bpy.data.materials.new(nom); k.use_nodes = True; N = k.node_tree.nodes; L = k.node_tree.links; b = N['Principled BSDF']; b.inputs['Metallic'].default_value = m
    if nom in ('verre',): b.inputs['Transmission Weight'].default_value = .85
    if nom == 'lueur': b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = 3
    # arêtes : même principe que dans le jeu
    be = N.new('ShaderNodeBevel'); be.inputs['Radius'].default_value = .0011; g = N.new('ShaderNodeNewGeometry'); d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L.new(be.outputs[0], d.inputs[0]); L.new(g.outputs['Normal'], d.inputs[1]); mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .985; mr.inputs[2].default_value = .88; L.new(d.outputs['Value'], mr.inputs[0])
    no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 90; no.inputs['Detail'].default_value = 6; mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(mr.outputs[0], mu.inputs[0]); L.new(no.outputs['Fac'], mu.inputs[1]); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*c, 1); mx.inputs[7].default_value = (.45, .44, .42, 1) if m else (*[x * 1.9 + .02 for x in c], 1); L.new(mu.outputs[0], mx.inputs[0]); L.new(mx.outputs[2], b.inputs['Base Color'])
    rr = N.new('ShaderNodeMapRange'); rr.inputs[3].default_value = r * .8; rr.inputs[4].default_value = r * 1.25; L.new(no.outputs['Fac'], rr.inputs[0]); L.new(rr.outputs[0], b.inputs['Roughness']); L.new(be.outputs[0], b.inputs['Normal'])
    if nom in ('poly', 'cuir', 'gomme', 'tissu'): n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1500 if nom != 'tissu' else 700; bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .0004; L.new(n2.outputs['Fac'], bu.inputs['Height']); L.new(be.outputs[0], bu.inputs['Normal']); L.new(bu.outputs[0], b.inputs['Normal'])
    if nom == 'bois': w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 16; w.inputs['Distortion'].default_value = 7; w.inputs['Detail Scale'].default_value = 2; w.bands_direction = 'Y'; mx.inputs[6].default_value = (*c, 1); cr = N.new('ShaderNodeMix'); cr.data_type = 'RGBA'; cr.inputs[6].default_value = (*c, 1); cr.inputs[7].default_value = (*[x * .38 for x in c], 1); L.new(w.outputs['Fac'], cr.inputs[0]); L.new(cr.outputs[2], mx.inputs[6]); b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .22
    return k
def regle_cycles(sp=48):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = sp; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.max_bounces = 5; s.render.threads_mode = 'FIXED'; s.render.threads = 2
def apercu(R, sortie, vues=('gauche', 'troisq'), taille=(1100, 620), sp=40, teintes={}, cadre=1.0):
    """Rend des vues de contrôle avec un éclairage de studio et les empile."""
    regle_cycles(sp); o, MA = maille_unique(R, 'apercu'); me = o.data; nr = np.concatenate([r['N'][r['F']].reshape(-1, 3) for r in R.values()]); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.normals_split_custom_set(nr.tolist()); us = sorted(set(MA.tolist()))
    for i in us: me.materials.append(_mat(MATS[i], teintes.get(MATS[i])))
    me.polygons.foreach_set('material_index', np.searchsorted(us, MA).astype(np.int32)); s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.32, .36, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    P = np.concatenate([r['P'] for r in R.values()]); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; L = float(max(hi[2] - lo[2], (hi[1] - lo[1]) * taille[0] / taille[1]))
    def lampe(p, l, f, k=(1, 1, 1)): d = bpy.data.lights.new('l', 'AREA'); d.size = l * L; d.energy = f * L * L * 9; d.color = k; q = bpy.data.objects.new('l', d); s.collection.objects.link(q); from mathutils import Vector; p = Vector(c) + Vector(p) * L; q.location = p; q.rotation_euler = (Vector(c) - p).to_track_quat('-Z', 'Y').to_euler()
    lampe((1.2, 1.5, .5), .9, 1.3, (1, .95, .88)); lampe((-1.3, 1.1, .2), .9, .8, (.8, .9, 1)); lampe((.3, .4, -1.7), .7, .9); lampe((.9, -.5, 1.4), .8, .35, (.85, .92, 1))
    d = bpy.data.cameras.new('c'); d.type = 'PERSP'; d.lens = 85; ca = bpy.data.objects.new('c', d); s.collection.objects.link(ca); s.camera = ca; d.clip_start = .01; from mathutils import Vector; F = []; s.render.resolution_x, s.render.resolution_y = taille; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    D = L * 85 / 36 * 1.12 / cadre
    for i, v in enumerate(vues):
        q = {'gauche': (1, .10, 0), 'droite': (-1, .10, 0), 'troisq': (.72, .38, .72), 'arriere': (.62, .45, -.78), 'dessus': (.02, 1, .02), 'troisqd': (-.72, .38, .72), 'face': (.05, .12, 1)}[v]; p = Vector(c) + Vector(q).normalized() * D; ca.location = p; z = (p - Vector(c)).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); from mathutils import Matrix; ca.matrix_world = Matrix(((x.x, y.x, z.x, p.x), (x.y, y.y, z.y, p.y), (x.z, y.z, z.z, p.z), (0, 0, 0, 1)))
        f = f'/tmp/ap_{os.getpid()}_{i}.png'; s.render.filepath = f; bpy.ops.render.render(write_still=True); F.append(f)
    from PIL import Image; I = [Image.open(f).convert('RGB') for f in F]; k = Image.new('RGB', (taille[0], taille[1] * len(I)))
    for i, im in enumerate(I): k.paste(im, (0, i * taille[1])); os.remove(F[i])
    k.save(sortie, quality=90); bpy.data.objects.remove(o)

def deplie(R, marge=.003):
    """Dépliage automatique de toute l'arme dans une seule image : ajoute R[p]['UV'] (par coin de triangle)."""
    o, MA = maille_unique(R, 'cuit'); bpy.context.view_layer.objects.active = o; [q.select_set(q == o) for q in bpy.context.scene.objects]; o.data.uv_layers.new(name='uv'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=marge, area_weight=.2, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.average_islands_scale()
    try: bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin_method='FRACTION', margin=marge, shape_method='CONCAVE')
    except Exception as e: print('rangement simple', e); bpy.ops.uv.pack_islands(margin=marge)
    bpy.ops.object.mode_set(mode='OBJECT'); uv = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['uv'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); k = 0
    for r in R.values(): n = len(r['F']); r['UV'] = uv[k:k + n]; k += n
    return o
def cuit(o, cote=1024, sp=12, port=.05):
    """R = occlusion, G = arêtes vives usées, B = creux. Tableau (cote, cote, 3) en octets."""
    s = bpy.context.scene; regle_cycles(sp); s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False; k = bpy.data.materials.new('cuit'); k.use_nodes = True; N = k.node_tree.nodes; L = k.node_tree.links; N.clear(); im = bpy.data.images.new('cuit', cote, cote, float_buffer=True, is_data=True); t = N.new('ShaderNodeTexImage'); t.image = im; N.active = t
    a = N.new('ShaderNodeAmbientOcclusion'); a.samples = 5; a.inputs['Distance'].default_value = port; a2 = N.new('ShaderNodeAmbientOcclusion'); a2.samples = 4; a2.inputs['Distance'].default_value = port * .10; be = N.new('ShaderNodeBevel'); be.samples = 5; be.inputs['Radius'].default_value = .0014; g = N.new('ShaderNodeNewGeometry'); d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L.new(be.outputs[0], d.inputs[0]); L.new(g.outputs['Normal'], d.inputs[1])
    m = N.new('ShaderNodeMapRange'); m.inputs[1].default_value = .995; m.inputs[2].default_value = .80; L.new(d.outputs['Value'], m.inputs[0]); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 3; L.new(a2.outputs['AO'], p.inputs[0]); L.new(m.outputs[0], mu.inputs[0]); L.new(p.outputs[0], mu.inputs[1]); c = N.new('ShaderNodeCombineColor'); L.new(a.outputs['AO'], c.inputs[0]); L.new(mu.outputs[0], c.inputs[1]); L.new(a2.outputs['AO'], c.inputs[2]); e = N.new('ShaderNodeEmission'); L.new(c.outputs[0], e.inputs[0]); u = N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0], u.inputs[0])
    o.data.materials.clear(); o.data.materials.append(k); bpy.context.view_layer.objects.active = o; [q.select_set(q == o) for q in s.objects]; s.render.bake.margin = 8; s.render.bake.margin_type = 'EXTEND'; bpy.ops.object.bake(type='EMIT', margin=8, use_clear=True)
    x = np.empty(cote * cote * 4, np.float32); im.pixels.foreach_get(x); x = x.reshape(cote, cote, 4)[::-1, :, :3]; import cv2; x = np.ascontiguousarray(x); x = cv2.bilateralFilter(x, 5, .12, 2.); return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)

import numba as nb
@nb.njit(fastmath=True, cache=True)
def _pose(uv, P, N, cote, pos, nor, ok):
    for t in range(len(uv)):
        x0, y0 = uv[t, 0] * cote; x1, y1 = uv[t, 1] * cote; x2, y2 = uv[t, 2] * cote; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(min(y0, y1, y2) - .5)), min(cote - 1, int(max(y0, y1, y2) + .5)) + 1):
            for x in range(max(0, int(min(x0, x1, x2) - .5)), min(cote - 1, int(max(x0, x1, x2) + .5)) + 1):
                px, py = x + .5, y + .5; u = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / d; v = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / d; w = 1 - u - v; e = min(u, v, w)
                if e < -.35 or (e < 0 and ok[y, x] >= e): continue
                if ok[y, x] >= 0 and e >= 0 and ok[y, x] < 2: continue
                u, v = max(0., min(1., u)), max(0., min(1., v)); s = max(1., u + v); u /= s; v /= s; w = 1 - u - v; pos[y, x] = P[t, 0] * w + P[t, 1] * u + P[t, 2] * v; nor[y, x] = N[t, 0] * w + N[t, 1] * u + N[t, 2] * v; ok[y, x] = e
def cuit_vite(R, cote=1024, port=.05, nao=30, nar=14):
    """Même masque que cuit(), par lancer de rayons embree : R = occlusion, G = arêtes vives, B = creux. Quelques secondes."""
    import cv2; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
    S = np.concatenate([r['P'][r['F']] for r in R.values()]).astype(np.float32); Nn = np.concatenate([r['N'][r['F']] for r in R.values()]).astype(np.float32); uv = np.concatenate([r['UV'] for r in R.values()]).astype(np.float64); sc = rs.EmbreeScene(); TriangleMesh(sc, S)
    pos, nor, ok = np.zeros((cote, cote, 3), np.float32), np.zeros((cote, cote, 3), np.float32), np.full((cote, cote), -9., np.float32); _pose(uv, S, Nn, cote, pos, nor, ok); m = ok > -5; p, n = pos[m], nor[m]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); k = len(p); a = np.where(np.abs(n[:, :1]) > .8, np.array([[0, 1, 0]], np.float32), np.array([[1, 0, 0]], np.float32)); t = np.cross(n, a); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.cross(n, t); g = np.random.default_rng(1)
    # cavités internes : une face d'un solide enfoncé dans un autre reste noire, sans gêne (elle ne se voit pas)
    ao = np.zeros(k, np.float32); cr = np.zeros(k, np.float32); o = p + n * 1.2e-4; tour = g.random(k).astype(np.float32) * 6.2832
    for i in range(nao):
        u = (i + .5) / nao; r = np.sqrt(u); an = tour + i * 2.39996; d = (t * (np.cos(an) * r)[:, None] + b * (np.sin(an) * r)[:, None] + n * np.sqrt(1 - u)).astype(np.float32); h = sc.run(o, d, query='DISTANCE'); h = np.where(h < 0, 1e9, h); ao += np.clip(1 - h / port, 0, 1) ** .6; cr += np.clip(1 - h / (port * .12), 0, 1)
    ar = np.zeros(k, np.float32); H = .0011
    for i in range(nar):
        e = (.0007, .0014)[i % 2] * (.7 + .6 * g.random()); an = tour + i * 6.2832 / nar; q = p + n * H + (t * np.cos(an)[:, None] + b * np.sin(an)[:, None]) * e; h = sc.run(q.astype(np.float32), (-n).astype(np.float32), query='DISTANCE'); h = np.where(h < 0, 1e9, h); ar += np.clip((h - H - .00022) / .0006, 0, 1)
    im = np.zeros((cote, cote, 3), np.float32); im[..., 0] = 1; im[..., 2] = 1; im[m] = np.stack([np.clip(1 - ao / nao * 1.15, .05, 1), np.clip(ar / nar * 1.9, 0, 1), np.clip(1 - cr / nao * 1.6, 0, 1)], 1)
    # marges autour des îlots, puis léger lissage
    w = m.astype(np.float32); 
    for _ in range(6): f = cv2.blur(im * w[..., None], (3, 3)); q = cv2.blur(w, (3, 3)); v = (w < .5) & (q > 1e-4); im[v] = (f / np.maximum(q, 1e-4)[..., None])[v]; w[v] = 1
    im = cv2.bilateralFilter(im, 5, .10, 1.6); return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)[::-1]

def ecrit_glb(chemin, objets, image=None, extras=None):
    """objets : {nom: dict(P, N, UV par coin, F, mat)} -> sommets dédoublonnés."""
    B = bytearray(); j = dict(asset=dict(version='2.0', generator='atelier armes Lyon'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[dict(name='arme')], accessors=[], bufferViews=[], buffers=[])
    if extras: j['asset']['extras'] = extras
    CT = {'float32': 5126, 'uint8': 5121, 'uint16': 5123, 'uint32': 5125}
    def vue(b, cible=None):
        while len(B) % 4: B.append(0)
        v = dict(buffer=0, byteOffset=len(B), byteLength=len(b)); 
        if cible: v['target'] = cible
        j['bufferViews'].append(v); B.extend(b); return len(j['bufferViews']) - 1
    def acc(a, cible, ty):
        a = np.ascontiguousarray(a); d = dict(bufferView=vue(a.tobytes(), cible), componentType=CT[str(a.dtype)], count=len(a), type=ty)
        if cible == 34962 and ty == 'VEC3': d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        j['accessors'].append(d); return len(j['accessors']) - 1
    for nom, r in objets.items():
        F = r['F'].reshape(-1); n = len(F); P, Nn = r['P'][F], r['N'][F]; uv = r['UV'].reshape(-1, 2) if 'UV' in r else np.zeros((n, 2)); ma = np.repeat(r['mat'], 3); cle = np.column_stack([np.round(P / 2e-6), np.round(Nn * 500), np.round(uv * 8192), ma]).astype(np.int64); _, u, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
        mv = np.zeros((len(u), 4), np.uint8); mv[:, 0] = ma[u]; at = dict(POSITION=acc(P[u].astype(np.float32), 34962, 'VEC3'), NORMAL=acc(Nn[u].astype(np.float32), 34962, 'VEC3'), TEXCOORD_0=acc(np.column_stack([uv[u][:, 0], 1 - uv[u][:, 1]]).astype(np.float32), 34962, 'VEC2'), _MAT=acc(mv, 34962, 'VEC4')); ix = acc(inv.astype(np.uint16 if len(u) < 65535 else np.uint32), 34963, 'SCALAR'); j['meshes'].append(dict(name=nom, primitives=[dict(attributes=at, indices=ix, material=0)])); j['nodes'].append(dict(name=nom, mesh=len(j['meshes']) - 1)); j['scenes'][0]['nodes'].append(len(j['nodes']) - 1)
    if image is not None:
        import io; from PIL import Image; b = io.BytesIO(); Image.fromarray(image).save(b, 'WEBP', quality=82, method=6); j['images'] = [dict(bufferView=vue(b.getvalue()), mimeType='image/webp', name='masque')]
        j['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)]; j['textures'] = [dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=0)))]; j['materials'][0]['occlusionTexture'] = dict(index=0); j['extensionsUsed'] = ['EXT_texture_webp']; j['extensionsRequired'] = ['EXT_texture_webp']
    while len(B) % 4: B.append(0)
    j['buffers'] = [dict(byteLength=len(B))]; t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); d = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(t) + 8 + len(B)) + struct.pack('<I', len(t)) + b'JSON' + t + struct.pack('<I', len(B)) + b'BIN\0' + bytes(B); open(chemin + '.tmp', 'wb').write(d); os.replace(chemin + '.tmp', chemin)
