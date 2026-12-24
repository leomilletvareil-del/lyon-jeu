"""Sur une machine de la ferme : photos de rue -> bandes nettes et lues, pour les secteurs d'un lot.
  python3 tools/devantures/ferme_lot.py <n>      lit kit/kit.tar.gz et tools/ferme/commande_devantures.json, écrit sortie/r_I_J.pkl et sortie/a_I_J.pkl"""
import os, sys, json, tarfile, time, shutil, subprocess, traceback
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); RAW = os.environ.setdefault('LYON_RAW', '/tmp/raw/'); EQ = RAW + 'eq_devantures/'
os.environ.update(LYON_FERME='1', LYON_RESEAUX=EQ + 'outils/', LYON_CMP=EQ + 'outils/cmp3.onnx', LYON_LIBRE='2e9', OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1'); os.environ.setdefault('LYON_TELE', '3'); os.environ.setdefault('LYON_COEURS', str(os.cpu_count() or 4))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# le kit arrive coupé en morceaux : GitHub refuse les fichiers de plus de 100 Mo
def lot(n, duree=float(os.environ.get('LYON_DUREE', 17000))):
    t0 = time.time(); os.makedirs(RAW, exist_ok=True); subprocess.run('cat "$K"/kit.tar.gz.* | tar xz -C "$C"', shell=True, check=True, env=dict(os.environ, K=R + '/kit', C=RAW)); os.makedirs(R + '/sortie', exist_ok=True); C = json.load(open(R + '/tools/ferme/commande_devantures.json')); L = next(l for l in C['lots'] if l['n'] == n)
    import pickle, cv2; cv2.setNumThreads(1); from accorde import chauffe; chauffe(); from poses import poses; from accorde import accorde; from robes import robes
    for s in L['secteurs']:
        I, J = map(int, s.split(',')); t = time.time()
        if t - t0 > duree: print('plus le temps pour', s, flush=True); continue
        try:
            poses(I, J, duree=duree - (t - t0))
            if not os.path.exists(f'{EQ}poses/s_{I}_{J}.pkl'): print((I, J), 'aucun panorama utile', flush=True); continue
            D = pickle.load(open(f'{EQ}poses/s_{I}_{J}.pkl', 'rb')); print('  poses', round(time.time() - t), 's', flush=True); Q = accorde(I, J, D); pickle.dump(Q, open(f'{EQ}poses/a_{I}_{J}.pkl', 'wb')); print('  accord', round(time.time() - t), 's', flush=True); r = robes(I, J, hd='LYON_SD' not in os.environ)
            for a, b in ((f'poses/a_{I}_{J}.pkl', f'a_{I}_{J}.pkl'), (f'robes/r_{I}_{J}.pkl', f'r_{I}_{J}.pkl')): shutil.copy(EQ + a, R + '/sortie/' + b)
            if r and os.path.exists(f'{EQ}lots/s_{I}_{J}.json'):         # mise en forme tout de suite : lumière, trous des vitres, pages
                try:
                    import gzip; from habille import habille, photos; photos.cache_clear(); H = json.load(open(f'{EQ}lots/s_{I}_{J}.json')); E, murs, n_ = habille(I, J, H['im'], H['TE'], H['OU']); im = {b: [f for f in l if f.get('ph')] for b, l in H['im'].items()}; json.dump(dict(im={b: l for b, l in im.items() if l}, murs=murs, bilan=n_), gzip.open(f'{R}/sortie/h_{I}_{J}.json.gz', 'wt'), ensure_ascii=False); [open(f'{R}/sortie/{k}', 'wb').write(v) for k, v in E.items()]
                except Exception: traceback.print_exc(); print('PAGES EN ÉCHEC', s, flush=True)
            print((I, J), len(r), 'façades photographiées,', round(os.path.getsize(f'{EQ}robes/r_{I}_{J}.pkl') / 1e6, 1), 'Mo,', round(time.time() - t), 's ; photos gardées', subprocess.run(['du', '-sh', EQ + 'pano'], capture_output=True, text=True).stdout.split()[0], flush=True)
        except Exception: traceback.print_exc(); print('ÉCHEC', s, flush=True)
if __name__ == '__main__': lot(int(sys.argv[1]))
