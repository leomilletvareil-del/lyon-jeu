"""Un lot de secteurs du laser sur une machine de GitHub : dalles 2023, relief définitif, arbres, hauteurs, toits, immeubles nouveaux. Lancé par .github/workflows/laser.yml ; résultats dans sortie/."""
import os, sys, json, lzma, pickle, time, traceback, subprocess, concurrent.futures as cf
import numpy as np
for v in ('OMP_NUM_THREADS', 'NUMBA_NUM_THREADS', 'OPENCV_FOR_THREADS_NUM', 'OPENBLAS_NUM_THREADS'): os.environ[v] = '1'
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI)); sys.path.insert(0, RAC + '/tools/laser'); T0 = time.time()
def dit(*a): print(f'{time.time() - T0:6.0f} s', *a, flush=True)
def deballe():
    for n in ('commun', 'bati', 'tk', 'toits'):
        for f, b in pickle.loads(lzma.open(f'{RAC}/kit/{n}.xz').read()).items(): os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(b)
    from commun import LAS
    q = np.frombuffer(lzma.open(f'{RAC}/kit/points.xz').read(), np.uint8); q = np.frombuffer(q.reshape(4, -1).T.tobytes(), np.int32).reshape(3, -1); p = np.cumsum(q, 1).T; assert abs(len(p) - int(np.load(LAS + 'pcrs/points_debut.npy')[-1])) < 2, len(p); np.save(LAS + 'pcrs/points_p.npy', (p / 100).astype(np.float32))
def une_dalle(n):
    import dalles as DA
    if os.path.exists(DA.D + n + '.npz'): return 1
    os.makedirs(DA.TMP, exist_ok=True); f = DA.TMP + n + '.laz'; t = time.time()
    for e in range(7):
        if subprocess.run(['curl', '-s', '-f', '--speed-limit', '400000', '--speed-time', '15', '-m', '150', '-o', f, DA.URL.format(n)]).returncode == 0:
            t1 = time.time()
            try: m, _ = DA.reduit(f, n); dit('dalle', n, round(m / 1e6, 1), 'Mpoints', round(t1 - t), '+', round(time.time() - t1), 's'); return 1
            except Exception as x: dit('dalle', n, 'ERREUR', repr(x))
            finally: os.path.exists(f) and os.remove(f)
        time.sleep(3 * (e + 1))
    dit('dalle', n, 'ABANDONNÉE'); return 0
S_ = None
def un_relief(q):
    """relief définitif d'un secteur ; au centre, version à part (relief/centre2)"""
    global S_
    import relief as R, sol2018, chaussee, dalles as DA
    from commun import fins
    try:
        if S_ is None: sol2018.D = f'/home/claude/raw/laser/ept/n{os.getpid()}/'; S_ = R.Sources(); S_.chaussees = chaussee.Chaussees(S_.voies)
        S_.sans_centre = 0 <= q[0] <= 3 and 0 <= q[1] <= 5; S_.nuage = sol2018.Nuage([q]); S_.nuage.prepare(q); t = time.time(); d, n, _ = R.calcule2(S_, *q); S_.nuage.ex.shutdown(wait=False)
        i = lambda a: np.where(np.isfinite(a), np.round(np.nan_to_num(a) * 200), DA.RIEN).astype(np.int16); o = {k: DA.code(i(d[k])) for k in ('h', 'p', 'eau')}; os.makedirs('sortie/relief', exist_ok=True)     # pas de 5 mm
        np.savez(f'sortie/relief/{q[0]}_{q[1]}.npz', src=DA.code(d['src']), part=d['part'], part23=d.get('part23', 0), centre=S_.sans_centre, **o); dit('relief', q, 'h', round(float(d['h'].min()), 1), round(float(d['h'].max()), 1), 'sol vu', d['part'], 'dont 2023', d.get('part23'), 'points levés', n, round(time.time() - t), 's'); return 1
    except Exception: traceback.print_exc(); dit('relief', q, 'ÉCHEC'); return 0
def une_suite(a):
    nom, q = a
    try: m = __import__(nom); t = time.time(); dit(nom, q, m.fait(*q), round(time.time() - t), 's'); return 1
    except Exception: traceback.print_exc(); dit(nom, q, 'ÉCHEC'); return 0
if __name__ == '__main__':
    LOT = json.loads(os.environ['LOT']); ET = LOT.get('etapes') or ['relief', 'arbres', 'toits', 'neufs']; S = [tuple(map(int, s.split('_'))) for s in LOT['secteurs']]; os.makedirs('sortie', exist_ok=True); deballe(); dit('kit déballé', len(S), 'secteurs')
    import suite, dalles as DA
    from commun import *
    N = set()
    for I, J in S:
        x0, z0 = origine(I, J); m = 66 if 'relief' in ET else 26; N |= {f'{a}_{b}' for a in range(int((x0 - m + OX) // 500) * 5, int((x0 + COTE + m + OX) // 500) * 5 + 1, 5) for b in range(int((OY - z0 - COTE - m) // 500) * 5, int((OY - z0 + m) // 500) * 5 + 1, 5)}
    N = sorted(N & DA.connues()); subprocess.run([sys.executable, '-c', f'import sys; sys.path.insert(0, "{RAC}/tools/laser"); import dalles, relief, arbres, toits, neufs'])      # numba compilé une fois
    if subprocess.run(['curl', '-s', '-f', '-m', '40', '-o', '/dev/null', 'https://download.data.grandlyon.com/ws/grandlyon/all.json']).returncode in (7, 28, 35): dit('cette machine ne joint pas le serveur de la Métropole : arrêt'); sys.exit(1)      # vu deux fois : des machines de GitHub restent sans réponse pendant des heures
    with cf.ProcessPoolExecutor(3) as x: dit(sum(x.map(une_dalle, N)), 'dalles sur', len(N))
    if 'relief' in ET:
        with cf.ProcessPoolExecutor(4) as x: dit(sum(x.map(un_relief, S)), 'reliefs sur', len(S))
    for nom in [e for e in ('arbres', 'toits', 'neufs') if e in ET]:
        with cf.ProcessPoolExecutor(4) as x: dit(nom, sum(x.map(une_suite, [(nom, q) for q in S])), 'sur', len(S))
    import shutil
    for d in [d for d in ('arbres', 'haut', 'toits', 'neufs') if d.replace('haut', 'arbres') in ET]:
        os.makedirs('sortie/' + d, exist_ok=True)
        for I, J in S:
            for e in ('npz', 'json', 'pkl'):
                f = LAS + f'{d}/{I}_{J}.{e}'; os.path.exists(f) and shutil.copy(f, 'sortie/' + d)
    dit('fini')
