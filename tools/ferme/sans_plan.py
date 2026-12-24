# Le fichier d'ordres de l'envoi contient directement ses lots : une étape de moins à attendre quand la ferme est pleine.   python3 sans_plan.py '<lots JSON>' < images.yml > images.yml de l'envoi
import sys, json
t = sys.stdin.read(); lots = json.loads(sys.argv[1]); i = t.index('  plan:\n'); j = t.index('  photo:\n'); t = t[:i] + t[j:]
k = t.find('  range:\n'); t = t[:k] if k > 0 else t   # plus d'étape de rangement : images.sh et reprend.sh prennent les images directement (gardées un jour)
t = t.replace('    needs: plan\n', '', 1); a = '${{ fromJSON(needs.plan.outputs.lots) }}'; assert t.count(a) == 1
sys.stdout.write(t.replace(a, json.dumps(lots, ensure_ascii=True)))
