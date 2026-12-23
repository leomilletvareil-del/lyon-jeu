"""Réseaux d'appoint (ONNX, processeur seul) : passants et véhicules (YOLOX-s, Apache 2.0), lecture des enseignes (PP-OCR, Apache 2.0). Tout le code autour est à nous.
  intrus(im) -> [(classe, score, x0, y0, x1, y1)]      textes(im) -> [(texte, score, boîte 4 x 2)]"""
import os, functools
import numpy as np, cv2
O = os.environ.get('LYON_RESEAUX', '/home/claude/raw/eq_devantures/outils/'); FILS = int(os.environ.get('LYON_FILS', '1'))
@functools.lru_cache(maxsize=4)
def reseau(p):
    import onnxruntime as ort
    s = ort.SessionOptions(); s.intra_op_num_threads = FILS; s.inter_op_num_threads = 1; s.enable_cpu_mem_arena = False; s.log_severity_level = 3; ort.set_default_logger_severity(3); return ort.InferenceSession(p, s, providers=['CPUExecutionProvider'])
def premier(*L): return next(p for p in L if os.path.exists(p))
GENES = {0: 'passant', 1: 'vélo', 2: 'voiture', 3: 'moto', 5: 'bus', 7: 'camion', 15: 'chat', 16: 'chien', 24: 'sac', 25: 'parapluie', 26: 'sac', 28: 'valise', 36: 'planche', 9: 'feu', 10: 'borne', 11: 'panneau', 12: 'parcmètre', 13: 'banc', 56: 'chaise', 58: 'plante', 60: 'table'}
def _yolo(im, seuil):
    n = reseau(O + 'yolox_s.onnx'); h, w = im.shape[:2]; k = min(640 / h, 640 / w); z = np.full((640, 640, 3), 114, np.uint8); q = cv2.resize(im, (int(w * k), int(h * k)), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR); z[:q.shape[0], :q.shape[1]] = q
    y = n.run(None, {n.get_inputs()[0].name: z.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]; g, st = [], []
    for s in (8, 16, 32): a = np.arange(640 // s); gx, gy = np.meshgrid(a, a); g.append(np.c_[gx.ravel(), gy.ravel()]); st.append(np.full(len(gx.ravel()), s))
    g, st = np.concatenate(g), np.concatenate(st)[:, None]; c = (y[:, :2] + g) * st; t = np.exp(y[:, 2:4]) * st; p = y[:, 4:5] * y[:, 5:]; cl = p.argmax(1); sc = p.max(1); m = sc > seuil; b = np.c_[c - t / 2, c + t / 2][m] / k; cl, sc = cl[m], sc[m]
    if not len(b): return []
    o = cv2.dnn.NMSBoxes([[float(a[0]), float(a[1]), float(a[2] - a[0]), float(a[3] - a[1])] for a in b], sc.astype(float).tolist(), seuil, .5); return [(int(cl[i]), float(sc[i]), *[float(v) for v in b[i]]) for i in np.array(o).ravel()]
def intrus(im, seuil=.22):
    """passants, véhicules, sacs… : l'image est coupée en carrés qui se recouvrent"""
    h, w = im.shape[:2]; out = []; pas = max(1, int(h * .8)); X = [0] if w <= h * 1.5 else list(range(0, w - int(h * .6), pas))
    for x in X: out += [(c, s, a + x, b, d + x, e) for c, s, a, b, d, e in _yolo(im[:, x:x + int(h * 1.25)], seuil) if c in GENES]
    return out
def _boites(im, seuil=.3, garde=.45, gonfle=1.7):
    n = reseau(premier(O + 'det.onnx', O + 'roue/rapidocr_onnxruntime/models/ch_PP-OCRv3_det_infer.onnx')); h, w = im.shape[:2]; H, W = max(32, round(h / 32) * 32), max(32, round(w / 32) * 32); z = cv2.resize(im, (W, H)).astype(np.float32) / 255.; z = (z - [.485, .456, .406]) / [.229, .224, .225]; p = n.run(None, {n.get_inputs()[0].name: z.transpose(2, 0, 1)[None].astype(np.float32)})[0][0, 0]; m = (p > seuil).astype(np.uint8); out = []
    for c in cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)[0]:
        if len(c) < 4 or cv2.contourArea(c) < 12: continue
        r = cv2.minAreaRect(c); q = np.zeros_like(m); cv2.fillPoly(q, [c], 1); s = float(p[q > 0].mean())
        if s < garde or min(r[1]) < 4: continue
        a, b = r[1]; e = a * b / (2 * (a + b)) * gonfle; box = cv2.boxPoints((r[0], (a + e * 2 * .62, b + e * 2 * .62), r[2])) * [w / W, h / H]; box = box[np.argsort(box[:, 0])]; g, d = box[:2], box[2:]; g, d = g[np.argsort(g[:, 1])], d[np.argsort(d[:, 1])]; out.append((s, np.float32([g[0], d[0], d[1], g[1]])))
    return out
@functools.lru_cache(maxsize=1)
def _lettres(): return [''] + [l.rstrip('\n') for l in open(O + 'latin_dict.txt', encoding='utf-8')] + [' ']
def lit(z):
    """texte d'une bande étroite -> (texte, confiance)"""
    n = reseau(O + 'latin_rec.onnx'); h, w = z.shape[:2]; W = int(np.clip(round(48 * w / h), 16, 1600)); q = cv2.resize(z, (W, 48), interpolation=cv2.INTER_AREA if h > 48 else cv2.INTER_CUBIC); q = cv2.copyMakeBorder(q, 0, 0, 0, max(0, 160 - W), cv2.BORDER_REPLICATE).astype(np.float32) / 127.5 - 1; p = n.run(None, {n.get_inputs()[0].name: q.transpose(2, 0, 1)[None]})[0][0]; D = _lettres(); i = p.argmax(1); s = p.max(1); t, v, a = '', [], -1
    for k, c in zip(i, s):
        if c > 0 and i is not None and k != a and k > 0: t += D[k] if k < len(D) else ''; v.append(c)
        a = k
    return t.strip(), float(np.mean(v)) if v else 0.
def textes(im, mini=.55):
    out = []
    for s, b in _boites(im):
        L, H = np.linalg.norm(b[1] - b[0]), np.linalg.norm(b[3] - b[0])
        if H < 6 or L < 6: continue
        z = cv2.warpPerspective(im, cv2.getPerspectiveTransform(b, np.float32([[0, 0], [L, 0], [L, H], [0, H]])), (int(L), int(H)), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        if H > 1.8 * L: z = cv2.rotate(z, cv2.ROTATE_90_COUNTERCLOCKWISE)
        t, c = lit(z)
        if t and c > mini: out.append((t, c, b))
    return out
if __name__ == '__main__':
    import sys, time
    im = cv2.imread(sys.argv[1]); t = time.time(); z = im[380:680, 200:900]; print(textes(z), round(time.time() - t, 2), 's'); t = time.time(); print(intrus(im[300:780]), round(time.time() - t, 2), 's')
