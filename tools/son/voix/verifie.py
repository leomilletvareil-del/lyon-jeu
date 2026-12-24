# Contrôle des paquets finis, tels que le jeu les lira : chaque réplique se décode, a la durée annoncée, un niveau normal, pas de saturation ; et chaque réplique de l'histoire a sa voix.
#   /home/claude/raw/eq_son/venv/bin/python tools/son/voix/verifie.py [h00 h01 …]     (tout, sans argument)
import json, os, sys, struct, subprocess, glob, concurrent.futures as cf
import numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); sys.path.insert(0, 'tools/son'); D = 'public/assets/son/voix'
from voix.texte import fichiers, a_dire
F = fichiers(); S = json.load(open(f'{D}/voix.json'))['f']; tot = [0, 0]; mal = []
for f in sys.argv[1:] or list(S):
    b = open(f'{D}/{f}.vx', 'rb').read(); assert b[:4] == b'VXL1', f; n = struct.unpack('<I', b[4:8])[0]; J = json.loads(b[8:8 + n]); R = J['r']; base = 8 + n
    def un(k):
        o, l, ms, lev, man = R[k]; r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', '24000', '-'], input=b[base + o:base + o + l], capture_output=True); x = np.frombuffer(r.stdout, np.float32); d = len(x) / 24; e = np.sqrt((x ** 2).mean()) if len(x) else 0; v = []
        if r.stderr: v.append('décodage : ' + r.stderr.decode()[:60])
        if not -10 < d - ms < 140: v.append(f'durée {d:.0f} pour {ms}')
        if not 0.012 < e < 0.35: v.append(f'niveau {20 * np.log10(e + 1e-9):.0f} dB')
        if len(x) and np.abs(x).max() > 1.05: v.append(f'crête {np.abs(x).max():.2f}')
        if abs(len(lev) / 2 * 40 - ms) > 90: v.append('lèvres trop courtes ou trop longues')
        return k, v, e
    with cf.ThreadPoolExecutor(3) as ex: L = list(ex.map(un, R))
    M = [x['cle'] for x in F.get(f, []) if a_dire(x['texte']) and x['cle'] not in R]; X = [(k, v) for k, v, _ in L if v]; mal += X; tot[0] += len(R); tot[1] += len(M); print(f"{f:22s} {len(R):4d} voix, {len(M):3d} sans voix {M[:4]}, {len(b) / 1e6:.2f} Mo, niveau {20 * np.log10(np.mean([e for *_, e in L])):.1f} dB, défauts {X[:3]}", flush=True)
print('total', tot[0], 'voix,', tot[1], 'sans voix,', len(mal), 'défauts')
