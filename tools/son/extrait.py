# Fabrique des extraits à écouter hors du jeu (pour juger les voix à l'oreille), à partir des paquets du jeu : shots/son/galerie_voix.mp3 (chaque personnage dit une phrase), shots/son/<mission>_<scène>.mp3 (une scène entière, pluie et musique).
#   /home/claude/raw/eq_son/venv/bin/python tools/son/extrait.py [galerie] [h00:telephone …]
import json, os, sys, struct, subprocess, glob
import numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); sys.path.insert(0, 'tools/son'); O = 'shots/son'; os.makedirs(O, exist_ok=True); SR = 44100
from voix.texte import fichiers; from voix.distribution import D as VOIX
F = fichiers(); X = {x['cle']: (f, x) for f, l in F.items() for x in l}; P = {}
def paquet(d, f):
    if (d, f) not in P: b = open(f'public/assets/son/{d}/{f}.vx', 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; P[d, f] = (json.loads(b[8:8 + n])['r'], b, 8 + n)
    return P[d, f]
def pcm(octets, fmt='mp3', ch=1): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', fmt, '-i', '-', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], input=octets, capture_output=True).stdout, np.float32).copy()
def dit(cle): R, b, o = paquet('voix', X[cle][0]); r = R.get(cle); x = pcm(b[o + r[0]:o + r[0] + r[1]])[int(0.045 * SR):] if r else None; return x[:int((r[2] / 1000 + 0.03) * SR)] if r else None
def ecrit(x, p): x = x / max(1.0, np.abs(x).max() / 0.95); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', p], input=x.astype(np.float32).tobytes()); print(p, round(len(x) / SR), 's')
def galerie():
    S = {}
    for p in glob.glob('/home/claude/raw/eq_son/etat/fait/*.json'):
        for r in json.load(open(p)):
            if r['cle'] in X and r['i'] == 0 and 3.2 < r['duree'] < 6.5 and r['per'] < 0.03 and not r['fichier'].startswith(('ambiance', 'portes')): S.setdefault(r['voix'], []).append(r)
    L = []; t = 0; N = []
    for v in VOIX:
        l = sorted(S.get(v, []), key=lambda r: -(r['score'] + 0.05 * min(10, r.get('f0_etendue') or 0)))
        for r in l[:6]:
            x = dit(r['cle'])
            if x is None: continue
            N.append(f"{int(t // 60)}:{int(t % 60):02d}  {v} : « {X[r['cle']][1]['texte']} »"); L += [x * 1.6, np.zeros(int(0.7 * SR))]; t += len(x) / SR + 0.7; break
    ecrit(np.concatenate(L), f'{O}/galerie_voix.mp3'); open(f'{O}/galerie_voix.txt', 'w').write('\n'.join(N) + '\n'); print(len(N), 'personnages')
def scene(f, bloc, musique='prologue', nappe='amb_pluie'):
    L = [np.zeros(int(1.2 * SR))]
    for x in F[f]:
        if x['bloc'] == bloc:
            y = dit(x['cle'])
            if y is not None: L += [y * 1.5, np.zeros(int(0.22 * SR))]
    v = np.concatenate(L + [np.zeros(2 * SR)]); m = pcm(open(f'public/assets/son/musique/{musique}.mp3', 'rb').read()); B = json.load(open('public/assets/son/bruits/bruits.json'))['sons'][nappe]; R, b, o = paquet('bruits', B[0]); r = R[B[1][0]]; q = pcm(b[o + r[0]:o + r[0] + r[1]]); n = len(v)
    e = np.convolve(np.abs(v), np.ones(SR // 5) / (SR // 5), 'same'); d = 1 - 0.62 * np.clip(e / 0.02, 0, 1); d = np.convolve(d, np.ones(SR // 2) / (SR // 2), 'same'); ecrit(v + np.resize(m, n) * 0.32 * d + np.resize(q, n) * 0.2, f'{O}/{f}_{bloc}.mp3')
A = sys.argv[1:] or ['galerie', 'h00:telephone']
for a in A: galerie() if a == 'galerie' else scene(*a.split(':'))
