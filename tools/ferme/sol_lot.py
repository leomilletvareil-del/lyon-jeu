"""Un lot de secteurs sur une machine de GitHub : déballe le kit, prend la photo aérienne, lance quatre copies de tools/sol/ville_entiere.py, range les résultats dans sortie/. Lancé par .github/workflows/sol.yml (variable LOT)."""
import os, sys, json, lzma, pickle, subprocess, time, glob, shutil, concurrent.futures as cf
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI)); sys.path[:0] = [ICI, RAC + '/tools/sol']; T0 = time.time(); dit = lambda *a: print(f'{time.time() - T0:6.0f} s', *a, flush=True)
LOT = json.loads(os.environ['LOT']); S = LOT['secteurs']; EQ = '/home/claude/raw/eq_rues/'; os.makedirs(EQ + 'log', exist_ok=True); os.makedirs('sortie', exist_ok=True); os.makedirs(RAC + '/public/ville/sol', exist_ok=True); import sol_kit
for f, b in pickle.load(lzma.open(f'{RAC}/kit/commun.xz')).items(): os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(b)
with lzma.open(f'{RAC}/kit/lot_{LOT["n"]}.xz') as z:
    while True:
        try: f, g, b = pickle.load(z)
        except EOFError: break
        sol_kit.pose(f, g, sol_kit.desserre(b))
if os.path.isdir(RAC + '/kit/plus'): shutil.copytree(RAC + '/kit/plus', '/home/claude/raw', dirs_exist_ok=True); dit('relevés plus récents posés')      # tools/ferme/sol_vite.sh
dit('kit déballé', len(S), 'secteurs')
os.environ['LYON_FERME'] = '1'; import ortho5
carres = sorted({q for s in S for q in ortho5.carres(*map(int, s.split('_')))})
RATE = [0]
def prise(q):
    if RATE[0] > 12: return False                                            # douze refus de suite : le service ne répond pas à cette machine
    r = bool(ortho5.prend(*q)); RATE[0] = 0 if r else RATE[0] + 1; return r
with cf.ThreadPoolExecutor(3) as x: ok = sum(x.map(prise, carres))                # trois demandes à la fois au plus : c'est un service public
if ok < .9 * len(carres): dit('PHOTO INJOIGNABLE', ok, 'sur', len(carres)); sys.exit(75)      # le lot échoue tout de suite ; sol_recolte.sh le relance sur une autre machine
dit('photo aérienne', ok, 'sur', len(carres)); dit('réseau des véhicules', os.path.exists(EQ + 'modele/yolo11s-obb.onnx'))
N = min(os.cpu_count() or 4, 4); P = []
for k in range(N):
    l = S[k::N]
    if not l: continue
    e = dict(os.environ, LYON_FERME='1', LYON_ETAT=f'/tmp/etat_{k}.json', OMP_NUM_THREADS='1', NUMBA_NUM_THREADS='1', OPENCV_FOR_THREADS_NUM='1'); P.append(subprocess.Popen([sys.executable, '-W', 'ignore', RAC + '/tools/sol/ville_entiere.py', '--duree', '18000', '--seul', ','.join(l)], env=e, stdout=open(f'/tmp/copie_{k}.txt', 'w'), stderr=subprocess.STDOUT))
[p.wait() for p in P]
for s in S:
    F = [f'{RAC}/public/ville/sol/{c}_{s}.pk' for c in 'tmvp']
    if not all(map(os.path.exists, F)): dit('INCOMPLET', s, [c for c, f in zip('tmvp', F) if not os.path.exists(f)])
    os.makedirs('sortie/sol', exist_ok=True); os.makedirs('sortie/tk', exist_ok=True)
    for f in F: os.path.exists(f) and shutil.copy(f, 'sortie/sol/')
    f = f'{EQ}tk/{s}.npz'; os.path.exists(f) and shutil.copy(f, 'sortie/tk/')
E_ = {}
for f in glob.glob('/tmp/etat_*.json'): E_.update(json.load(open(f)))
json.dump(E_, open(f'sortie/etat_{LOT["n"]}.json', 'w')); dit('fini', len(glob.glob('sortie/sol/t_*')), 'secteurs sur', len(S))
for f in sorted(glob.glob('/tmp/copie_*.txt')): print(open(f).read())
