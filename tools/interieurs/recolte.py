"""Range les intérieurs calculés sur la ferme : shots/interieurs_ferme/<clé>.pk et <clé>.plan.json -> public/assets/interieurs/ (et reels.json) ; pièces de vitrine -> raw/eq_boutiques/interieurs/.   python3 tools/interieurs/recolte.py [dossier]"""
import json, os, shutil, sys
from retouches import retouche, maille, POSES
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = sys.argv[1] if len(sys.argv) > 1 else RAC + '/shots/interieurs_ferme'; P = RAC + '/public/assets/interieurs/'; R = P + 'reels.json'; J = json.load(open(R)) if os.path.exists(R) else {}; n = 0
for f in sorted(os.listdir(D)):
    c = f[:-3]
    if f.endswith('.pk') and os.path.exists(f'{D}/{c}.plan.json'): shutil.copy(f'{D}/{f}', P + f + '.neuf'); maille(c, P + f + '.neuf'); os.replace(P + f + '.neuf', P + f); J[c] = json.load(open(f'{D}/{c}.plan.json')); retouche(c, J[c]['plan']); J[c]['pose'] = POSES.get(c, J[c].get('pose') or {}); n += 1; print(c, os.path.getsize(P + f) // 1000, 'ko')
    elif f.endswith('.png') or (f.endswith('.json') and not f.endswith('.plan.json')): shutil.copy(f'{D}/{f}', '/home/claude/raw/eq_boutiques/interieurs/' + f)
if n: open(R + '.tmp', 'w').write(json.dumps(J, ensure_ascii=False, separators=(',', ':'))); os.replace(R + '.tmp', R)
if n: import subprocess; subprocess.run([sys.executable, RAC + '/tools/interieurs/matieres.py']); subprocess.run(['node', RAC + '/tools/interieurs/place.mjs'])
print(n, 'intérieurs rangés')
