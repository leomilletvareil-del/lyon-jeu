# Récolte des voix : lit resultats/voix-etat, prend les meilleures prises dans les branches des lots, fabrique public/assets/son/voix/*.vx. Peut se relancer à volonté : ne télécharge que le nouveau.
#   python3 tools/son/recolte.py            bilan puis paquets
#   python3 tools/son/recolte.py h34 rue    ces paquets-là seulement (les autres restent tels quels)
#   python3 tools/son/recolte.py bilan      bilan seulement (combien de faites, lesquelles sont faibles)
import sys, os, subprocess, json, collections
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); sys.path.insert(0, 'tools/son')
from voix.paquets import tout, meilleures, choisit, signatures
from voix.texte import fichiers, ORDRE
B = '/home/claude/raw/eq_son'; os.makedirs(f'{B}/lots', exist_ok=True)
def git(*a): return subprocess.run(['flock', '/tmp/lyon-ferme-git', 'git', *a], capture_output=True, text=True)
def branche(b, d): git('fetch', '-q', '--depth', '1', 'origin', f'+refs/heads/{b}:refs/ferme/{b}'); os.makedirs(d, exist_ok=True); r = subprocess.run(f'git archive refs/ferme/{b} | tar -x -C {d}', shell=True, capture_output=True, text=True); git('update-ref', '-d', f'refs/ferme/{b}'); return r.returncode == 0
subprocess.run(['rm', '-rf', f'{B}/etat']); branche('resultats/voix-etat', f'{B}/etat')
F = fichiers(); SG = signatures(F); R = meilleures(f'{B}/etat'); S = choisit(R, SG.get)
for f in ORDRE:
    L = [x['cle'] for x in F.get(f, [])]
    if L: d = [S[k] for k in L if k in S]; print(f"{f:22s} {len(d):4d}/{len(L):<4d} à jour {sum(S[k]['sign'] == SG.get(k) for k in L if k in S):4d} bonnes {sum(r['ok'] for r in d):4d}  écart moyen {sum(r['per'] for r in d) / max(1, len(d)):.3f}  ressemblance {sum(r.get('sim', 0) for r in d) / max(1, len(d)):.2f}")
json.dump([r for r in S.values() if not r['ok']], open(f'{B}/faibles.json', 'w'), ensure_ascii=False, indent=0)
if 'bilan' not in sys.argv:
    def prends(lots):
        for l in lots:
            if not os.path.isdir(f'{B}/lots/{l}'): branche(f'resultats/voix-{l}', f'{B}/lots/{l}')
        return f'{B}/lots'
    s = tout(B, f'{B}/etat', 'public/assets/son/voix', prends, seul=set(a for a in sys.argv[1:] if a != 'bilan') or None); print('total', round(sum(v['o'] for v in s.values()) / 1e6, 1), 'Mo,', sum(v['n'] for v in s.values()), 'répliques')
