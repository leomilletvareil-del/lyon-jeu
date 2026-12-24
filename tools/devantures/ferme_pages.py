"""Pages de devantures (photo entière) calculées sur la ferme, à partir des bandes déjà revenues sur leurs branches de résultats : rien n'est redemandé à Panoramax.
  python3 tools/devantures/ferme_pages.py prepare <nom> <envoi des bandes, ex. centre-203658> [I,J …]     -> kit et commande
  python3 tools/devantures/ferme_pages.py lot <n>                                                            (sur la machine de la ferme)"""
import os, sys, json, gzip, pickle, tarfile, io, re, time, subprocess, shutil, traceback
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def prepare(nom, source, S):
    from facades import fiche, EQ; from ferme_kit import ses_lots
    t0 = time.time(); L = json.load(open(f'{EQ}ferme/envois/{source}.json'))['lots']; os.makedirs(EQ + 'ferme/kit', exist_ok=True); p = EQ + 'ferme/kit/pages.tar.gz'; z = tarfile.open(p + '.tmp', 'w:gz', compresslevel=5); met = lambda n, b: (lambda t: (setattr(t, 'size', len(b)), z.addfile(t, io.BytesIO(b))))(tarfile.TarInfo('eq_devantures/' + n)); out = []
    for l in L:
        s = [q for q in l['secteurs'] if not S or q in S]
        for q in s: I, J = map(int, q.split(',')); met(f'lots/s_{I}_{J}.json', ses_lots(I, J)); met(f'fac/s_{I}_{J}.pkl', pickle.dumps(fiche(I, J), protocol=4))
        if s: out.append(dict(n=l['n'], secteurs=s))
    for n in ('latin_rec.onnx', 'latin_dict.txt'): met('outils/' + n, open(EQ + 'outils/' + n, 'rb').read())
    met('outils/det.onnx', open(EQ + 'outils/roue/rapidocr_onnxruntime/models/ch_PP-OCRv3_det_infer.onnx', 'rb').read()); met('outils/cmp3.onnx', open('/home/claude/raw/eq_photo/modeles/cmp3.onnx', 'rb').read())
    met('outils/yolox_s.onnx', open(EQ + 'outils/yolox_s.onnx', 'rb').read()); z.close(); os.replace(p + '.tmp', p); json.dump(dict(nom=nom, source=source, lots=out), open(R + '/tools/ferme/commande_pages.json', 'w')); print(sum(len(l['secteurs']) for l in out), 'secteurs,', len(out), 'machines, kit', round(os.path.getsize(p) / 1e6, 1), 'Mo', round(time.time() - t0), 's')
def lot(n):
    RAW = os.environ.setdefault('LYON_RAW', '/tmp/raw/'); EQ = RAW + 'eq_devantures/'; os.environ.update(LYON_FERME='1', LYON_RESEAUX=EQ + 'outils/', LYON_CMP=EQ + 'outils/cmp3.onnx', OMP_NUM_THREADS='1'); os.environ.setdefault('LYON_COEURS', str(os.cpu_count() or 4)); os.environ.setdefault('LYON_TELE', '3'); os.environ.setdefault('LYON_LIBRE', '2e9'); os.makedirs(EQ + 'robes', exist_ok=True); os.makedirs(EQ + 'poses', exist_ok=True); os.makedirs(R + '/sortie', exist_ok=True); subprocess.run('cat "$K"/pages.tar.gz.* | tar xz -C "$C"', shell=True, check=True, env=dict(os.environ, K=R + '/kit', C=RAW)); import cv2; cv2.setNumThreads(1); from habille import habille; C = json.load(open(R + '/tools/ferme/commande_pages.json')); L = next(l for l in C['lots'] if l['n'] == n)
    for f in os.listdir(R + '/bandes'):
        if re.fullmatch(r'[ra]_-?\d+_-?\d+\.pkl', f): shutil.move(R + '/bandes/' + f, EQ + ('robes/' if f[0] == 'r' else 'poses/') + f)
    for q in L['secteurs']:
        I, J = map(int, q.split(','))
        if not os.path.exists(f'{EQ}robes/r_{I}_{J}.pkl'): print((I, J), 'pas de bandes', flush=True); continue
        try:
            D = json.load(open(f'{EQ}lots/s_{I}_{J}.json')); E, murs, n_ = habille(I, J, D['im'], D['TE'], D['OU']); im = {b: [f for f in l if f.get('ph')] for b, l in D['im'].items()}; json.dump(dict(im={b: l for b, l in im.items() if l}, murs=murs, bilan=n_), gzip.open(f'{R}/sortie/h_{I}_{J}.json.gz', 'wt'), ensure_ascii=False)
            for k, v in E.items(): open(f'{R}/sortie/{k}', 'wb').write(v)
        except Exception: traceback.print_exc(); print('ÉCHEC', q, flush=True)
if __name__ == '__main__':
    a = sys.argv[1:]; lot(int(a[1])) if a[0] == 'lot' else prepare(a[1], a[2], [q for q in a[3:] if re.fullmatch(r'-?\d+,-?\d+', q)])
