"""Ancien sommaire des façades (public/assets/facades/index.json), lu par le moteur d'avant le 23 décembre. Le nouveau lit ville/index.json (tools/index_ville.py), que ce script refait aussi.
   python3 tools/kit-facades/index_secteurs.py        ne relit que les fichiers changés"""
import sys, os, re, json, glob, subprocess
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, R + '/tools/ville')
from paquet import lit
subprocess.run([sys.executable, R + '/tools/index_ville.py'], stdout=subprocess.DEVNULL); but, memo = R + '/public/assets/facades/index.json', '/tmp/lyon-index-facades.json'
if os.path.exists(but):
    M = json.load(open(memo)) if os.path.exists(memo) else {}; S = []
    for f in sorted(glob.glob(R + '/public/ville/facades/s_*.pk')):
        m = re.findall(r's_(-?\d+)_(-?\d+)\.pk$', f)
        if not m: continue
        q = f.replace('/s_', '/p_'); cle = f"{os.path.getmtime(f)}/{os.path.getmtime(q) if os.path.exists(q) else 0}"; e = M.get(f)
        if not e or e[0] != cle: d = lit(f); e = M[f] = [cle, sum(len(v['im']) for k, v in d.items() if k.startswith('t_')), sum(k.startswith('lo_') for k in d), len(lit(q)) if os.path.exists(q) else 0]
        S.append([int(m[0][0]), int(m[0][1]), *e[1:]])
    json.dump(M, open(memo, 'w')); json.dump(dict(cote=2048, secteurs=S), open(but + '.tmp', 'w'), separators=(',', ':')); os.replace(but + '.tmp', but); print(S)
