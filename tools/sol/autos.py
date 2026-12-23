"""Repère les véhicules visibles sur la photo aérienne 2023 (réseau YOLO11-OBB, outil de fabrication non distribué) : ils cachent la chaussée et ses marquages.
autos(x0, z0, x1, z1) -> liste de (x, z, longueur, largeur, angle rad, confiance, gros)"""
import numpy as np, cv2, os
import ortho5
MOD = '/home/claude/raw/eq_rues/modele/yolo11s-obb.onnx'; _s = None
def session():
    global _s
    if _s is None:
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = 2; _s = ort.InferenceSession(MOD, o, providers=['CPUExecutionProvider'])
    return _s
def autos(x0, z0, x1, z1, pas=.16, seuil=.22, im=None, utile=None):
    if not os.path.exists(MOD) and os.environ.get('LYON_FERME'): return []                 # réseau introuvable sur la machine louée : on s'en passe, c'est dit dans le journal du lot
    S = session(); im = ortho5.vue(x0, z0, x1, z1, pas) if im is None else im; h, w = im.shape[:2]; R = []
    # les rues à l'ombre sont éclaircies avant la lecture
    L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB); L[:, :, 0] = cv2.createCLAHE(3.0, (max(2, h // 160), max(2, w // 160))).apply(L[:, :, 0]); im = cv2.cvtColor(L, cv2.COLOR_LAB2BGR)
    for j in range(0, max(1, h - 80), 540):
        for i in range(0, max(1, w - 80), 540):
            t = np.full((640, 640, 3), 114, np.uint8); c = im[j:j + 640, i:i + 640]; t[:c.shape[0], :c.shape[1]] = c
            if c.max() == 0 or utile is not None and not utile(x0 + i * pas, z0 + j * pas, x0 + (i + 640) * pas, z0 + (j + 640) * pas): continue
            o = S.run(None, {'images': (t[:, :, ::-1].transpose(2, 0, 1)[None].astype(np.float32) / 255)})[0][0]
            p = o[4:19]; k = (np.maximum(p[9], p[10]) > seuil); q = o[:, k]
            for a in q.T: R.append(((a[0] + i) * pas + x0, (a[1] + j) * pas + z0, a[2] * pas, a[3] * pas, float(a[19]), float(max(a[13], a[14])), a[13] > a[14]))
    if not R: return []
    R.sort(key=lambda r: -r[5]); g = []; b = [(((r[0] - x0) * 10, (r[1] - z0) * 10), (r[2] * 10, r[3] * 10), np.degrees(r[4])) for r in R]
    k = cv2.dnn.NMSBoxesRotated(b, [r[5] for r in R], seuil, .35); return [R[int(i)] for i in np.array(k).ravel()]
def masque(L, x0, z0, pas, w, h, marge=.25):
    m = np.zeros((h, w), np.uint8)
    for x, z, a, b, t, c, g in L: cv2.fillConvexPoly(m, np.round(cv2.boxPoints((((x - x0) / pas, (z - z0) / pas), ((a + 2 * marge) / pas, (b + 2 * marge) / pas), np.degrees(t)))).astype(np.int32), 1)
    return m
