"""Range les secteurs revenus de la ferme : contrôle chaque paquet, puis le pose d'un coup (os.replace) dans public/ville/sol/ ; couches t et k dans raw/eq_rues/tk/ ; état dans raw/eq_rues/etat.json ; sommaire refait."""
import sys, os, glob, json, shutil, subprocess
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [RAC + '/tools/ville', RAC + '/tools/sol']; import paquet, ville_entiere as V
R = sys.argv[1]; D = RAC + '/public/ville/sol/'; n = rate = 0; e = V.lis(); E = {}
for f in glob.glob(R + '/etat_*.json'): E.update(json.load(open(f)))
def fini(m):
    """vrai si la fiche existe et n'a ni NaN ni infini (le navigateur refuserait tout le secteur)"""
    try: json.dumps(m, allow_nan=False); return bool(m)
    except ValueError: return False
MAUVAIS = set()
for f in sorted(glob.glob(R + '/sol/*.pk')):
    try: assert fini(paquet.lit(f)['meta']), 'nombre illisible (NaN)'; shutil.copy(f, D + os.path.basename(f) + '.tmp'); os.replace(D + os.path.basename(f) + '.tmp', D + os.path.basename(f)); n += 1
    except Exception as x: rate += 1; MAUVAIS.add(os.path.basename(f)[2:-3]); print('refusé', os.path.basename(f), x)
for f in glob.glob(R + '/tk/*.npz'): shutil.copy(f, V.EQ + 'tk/.' + os.path.basename(f)); os.replace(V.EQ + 'tk/.' + os.path.basename(f), V.EQ + 'tk/' + os.path.basename(f))
for k, v in E.items():
    if k not in MAUVAIS and all(os.path.exists(f'{D}{c}_{k}.pk') for c in 'tmvp'): e[k] = v
V.ecris(e); subprocess.run([sys.executable, RAC + '/tools/index_ville.py'], stdout=subprocess.DEVNULL); MAUVAIS and open('/tmp/sol_a_refaire.txt', 'a').write('\n'.join(sorted(MAUVAIS)) + '\n'); print(n, 'fichiers rangés', rate, 'refusés', len(E), 'secteurs ; reste à faire', sum(not os.path.exists(f'{D}t_{a}_{b}.pk') for a, b, *_ in json.load(open(V.EQ + 'src/secteurs.json'))))
