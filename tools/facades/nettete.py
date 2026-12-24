"""Passe de netteté (facultative, longue) : image proche ×4 par Real-ESRGAN compact puis réduite à 20 px/m, pour les rues principales d'abord.
  tools/verrou.sh python3 tools/facades/nettete.py I,J [I,J …] [--duree s] [--toutes]"""
import sys, time
from traite import *
_sr = None
def agrandit4(im):
    """im BGR uint8 -> ×4 ; par tuiles recouvrantes (mémoire et fluidité)"""
    global _sr
    if _sr is None:
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = 1; o.enable_cpu_mem_arena = False; _sr = ort.InferenceSession(EQ + 'modeles/esr.onnx', o, providers=['CPUExecutionProvider'])
    h, w = im.shape[:2]; out = np.zeros((h * 4, w * 4, 3), np.uint8); T, m = 192, 10; x = cv2.copyMakeBorder(im, m, m, m, m, cv2.BORDER_REFLECT_101 if min(h, w) > m + 1 else cv2.BORDER_REPLICATE); x = cv2.cvtColor(x, cv2.COLOR_BGR2RGB).astype(np.float32).transpose(2, 0, 1) / 255
    for y0 in range(0, h, T):
        for x0 in range(0, w, T):
            y1, x1 = min(h, y0 + T), min(w, x0 + T); z = x[:, y0:y1 + 2 * m, x0:x1 + 2 * m]
            if np.ptp(z, axis=(1, 2)).max() < .02: out[y0 * 4:y1 * 4, x0 * 4:x1 * 4] = (z.mean((1, 2))[::-1] * 255); continue
            r = _sr.run(None, {'x': np.ascontiguousarray(z)[None]})[0][0][:, 4 * m:-4 * m, 4 * m:-4 * m]; out[y0 * 4:y1 * 4, x0 * 4:x1 * 4] = (np.clip(r.transpose(1, 2, 0)[..., ::-1], 0, 1) * 255 + .5)
    return out
PNET = 20
if __name__ == '__main__':
    a = sys.argv[1:]; dur = float(a[a.index('--duree') + 1]) if '--duree' in a else 1e9; t0 = time.time(); n = 0
    for s in [x for x in a if ',' in x and x[0].isdigit()]:
        I, J = map(int, s.split(',')); dos = f'{F_}s_{I}_{J}/'
        for T in secteur(I, J).values():
            for b in T:
                p = f"{dos}{b['id']}.pkl"
                if not os.path.exists(p): continue
                Q = pickle.load(open(p, 'rb')); chg = False
                for f, r in zip(b['facades'], Q['F']):
                    if not r.get('px') or r.get('pxh') or f['L'] < 3 or not (grande(f.get('rue')) or '--toutes' in a) or r['etat'] not in ('bon', 'partiel'): continue
                    im = dec(r['px']); d = r['e']['rd']; y = min(im.shape[0], int((f['v1'] - d['y']) / (f['v1'] - f['v0']) * im.shape[0]) + 8) if d else im.shape[0]; w, h = taille(f, PNET); k = PNET * (f['v1'] - f['v0']) / h
                    g = agrandit4(im[:y]); hh = int(round(y * h / im.shape[0])); z = np.empty((h, w, 3), np.uint8); z[:hh] = cv2.resize(g, (w, hh), interpolation=cv2.INTER_AREA)
                    if hh < h: z[hh:] = np.uint8(np.clip(r['T'], 0, 255))
                    r['pxh'] = enc(z, 94); chg = True; n += 1
                if chg: pickle.dump(Q, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p)
                if time.time() - t0 > dur: print('pause', s, n, flush=True); sys.exit(3)
        print(s, 'netteté', n, round(time.time() - t0), 's', flush=True)
