"""Images d'étalage rendues par Blender en lumière douce : cagettes vues de dessus, bouquets, feuillages, bacs de livres.
   tools/verrou.sh python3 tools/boutiques/decors_rendus.py   -> /home/claude/raw/eq_boutiques/decors/*.png + hauteurs.json"""
from garnir import *
import interieurs as I, json, sys
S = '/home/claude/raw/eq_boutiques/decors/'; os.makedirs(S, exist_ok=True)
def monde(f=1.):
    s = bpy.context.scene; s.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = f
def cam(ortho, loc, rot): 
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = ortho; c.clip_end = 50; o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
def sort(nom, w, h, alpha):
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = alpha; s.render.image_settings.color_mode = 'RGBA'; p = '/tmp/bq_dec.exr'; s.render.filepath = p; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(p, check_existing=False); a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); a = a.reshape(h, w, 4)[::-1]
    al = np.clip(a[..., 3:], 0, 1); c = a[..., :3] / np.maximum(al, .05); c = np.clip(np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055), 0, 1); cv2.imwrite(f'{S}{nom}.png', (np.dstack([c[..., ::-1], al]) * 255 + .5).astype(np.uint8)); print(nom, flush=True)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); s = scene(256, 256, 40); HT = {}
    fr = [('pommes', 'apple_redDelicous_a01', .082), ('vertes', 'apple_grannySmith_a01', .08), ('citrons', 'lemon_a00', .075), ('tomates', 'tomato_a01', .085), ('peches', 'peach_a01', .078), ('aubergines', 'eggplant_a01', .19), ('courgettes', 'zucchini_a01', .19), ('poivrons', 'bellPepper_a01', .095), ('patates', 'potato_a01', .085), ('oignons', 'onion_a01', .075), ('carottes', 'freshCarrot_a02', .17), ('bananes', 'banana_bunch_a01', .2)]
    for n, k, l in fr:
        vide(); monde(1.1); R.seed(len(n)); bois = mat('cagette', 'D9B98A', .8, tex='Wood066', t=.8); boite(-.27, .27, -.18, .18, -.02, 0, bois)
        for c in range(4):
            nx, ny = max(1, int(.52 / l)), max(1, int(.34 / (l * (.85 if l < .1 else .45)))); d = c * l * (.42 if l < .1 else .22)
            if c == 3 and l < .1: nx -= 2; ny -= 1
            [pose(I.FR(k), (-.26 + (i + .5) * .52 / max(1, int(.52 / l))) * (1 if c < 3 else .8) + R.uniform(-.012, .012), -.17 + (j + .5) * .34 / ny + R.uniform(-.008, .008), .01 + d, R.uniform(0, 360) if l < .1 else R.uniform(-25, 25), l=l) for i in range(nx) for j in range(ny)]
        cam(.52, (0, 0, 3), (0, 0, 0)); sort('cag_' + n, 256, 168, False); p = profondeur('/tmp/bq_h.exr', axe=2, maxi=2.); g = cv2.resize(cv2.GaussianBlur(p, (0, 0), 9), (8, 6), interpolation=cv2.INTER_AREA); HT[n] = [[round(float(v), 3) for v in r] for r in g]
    fl = 'E9577A F7F3EA E8A72F C8372D 8E5BB5 F4C7D2'.split()
    for k in range(6): vide(); monde(1.); objet(bouquet(k, .42), 0, 0, 0, 0, 1.1, c=fl[k]); objet(bouquet(k + 2, .36), .02, .03, 0, 1, 1.1, c=fl[(k * 2 + 1) % 6]); lampe(-1, -1.5, 2, 30, 'FFFFFF', l=(1, 1), vise=(0, 0, .3)); cam(.62, (0, -3, .31), (math.pi / 2, 0, 0)); sort(f'bouquet{k}', 256, 256, True)
    # feuillages : buis taillé, olivier, laurier
    def feuillage(n, L, w, c, boule):
        g = np.random.default_rng(3); V, F = [], []
        for i in range(n):
            p = g.normal(size=3); p /= np.linalg.norm(p); q = p * (.5 * boule * g.uniform(.82, 1.) if boule else g.uniform(.1, .5)); d = p + g.normal(size=3) * .7; d /= np.linalg.norm(d); s = np.cross(d, g.normal(size=3)); s /= np.linalg.norm(s); o = len(V); V += [tuple(q), tuple(q + d * L * .5 + s * w), tuple(q + d * L), tuple(q + d * L * .5 - s * w)]; F.append((o, o + 1, o + 2, o + 3))
        return maillage('fe', V, F, mat(None, c, .5))
    for n, a in (('buis', (9000, .035, .011, '3E5F2C', 1)), ('olivier', (2600, .075, .009, '7C8A68', 0)), ('laurier', (2600, .085, .018, '37552E', 0))):
        vide(); monde(.8); objet(feuillage(*a), 0, 0, 0); lampe(-1.5, -2, 3, 120, 'FFF6E4', l=(1.5, 1.5), vise=(0, 0, 0)); cam(1.12, (0, -4, 0), (math.pi / 2, 0, 0)); sort(n, 256, 256, True)
    for k in range(2):
        vide(); monde(1.1); R.seed(k); boite(-.5, .5, -.2, .2, -.02, 0, mat(None, '6A4A30', .7))
        for j in range(2):
            x = -.49
            while x < .47: t = R.choice((.012, .018, .024, .03)); objet(petit(t, .15, .2, OBJ(.6), .002), x + t / 2, -.1 + j * .2, R.uniform(0, .03), 0, c=pris('livres')); x += t + .001
        cam(1.0, (0, 0, 3), (0, 0, 0)); sort(f'bac{k}', 384, 154, False)
    json.dump(HT, open(S + 'hauteurs.json', 'w'))
