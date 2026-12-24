# Sur la ferme : télécharge les candidats de FSD50K, les écoute (CLAP : ressemblance entre un son et une phrase), garde les meilleurs, les prépare pour le jeu (boucles sans couture, pas séparés un à un, niveaux).
import json, os, subprocess, time, concurrent.futures as cf
import numpy as np, soundfile as sf, librosa
from bruits.besoins import TOUT, A
S = 'sortie'; SR = 44100; ADR = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{s}/{id}.wav'
CONTRE = ['music playing', 'a person speaking close to the microphone', 'loud digital noise and distortion', 'a child voice', 'cartoon or video game sound effect']

def tire(c):
    p = f"/tmp/fsd/{c['id']}.wav"
    if not os.path.exists(p): subprocess.run(['curl', '-s', '-L', '--retry', '3', '-m', '90', '-o', p, ADR.format(**c)])
    try: x, sr = sf.read(p, dtype='float32', always_2d=True); x = x.mean(1); return x if sr == SR else librosa.resample(x, orig_sr=sr, target_sr=SR)
    except Exception: return None
class Clap:
    def __init__(self):
        import torch; from transformers import ClapModel, ClapProcessor
        self.t = torch; self.m = ClapModel.from_pretrained('laion/larger_clap_general').eval(); self.p = ClapProcessor.from_pretrained('laion/larger_clap_general')
    def texte(self, L):
        with self.t.no_grad(): e = self.m.get_text_features(**self.p(text=L, return_tensors='pt', padding=True)); e = getattr(e, 'pooler_output', e); return (e / e.norm(dim=-1, keepdim=True)).numpy()
    def son(self, x):
        y = librosa.resample(x, orig_sr=SR, target_sr=48000); n = 480000; W = [y[i:i + n] for i in range(0, max(1, len(y) - n // 2), n)][:3]
        with self.t.no_grad(): e = self.m.get_audio_features(**self.p(audio=W, sampling_rate=48000, return_tensors='pt')); e = getattr(e, 'pooler_output', e); e = e.numpy().mean(0); return e / np.linalg.norm(e)
def rms(x, n=441): m = len(x) // n; return np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1) + 1e-12)
def db(v): return 20 * np.log10(v + 1e-9)
def qualite(x):
    e = db(rms(x)); return dict(duree=round(len(x) / SR, 2), haut=round(float(np.percentile(e, 95)), 1), fond=round(float(np.percentile(e, 8)), 1), sature=round(float((np.abs(x) > 0.985).mean() * 1e4), 1))
def aigu(x): f = np.abs(np.fft.rfft(x[:SR * 8] * np.hanning(len(x[:SR * 8])))); q = np.fft.rfftfreq(len(x[:SR * 8]), 1 / SR); return float(q[np.searchsorted(np.cumsum(f ** 2) / (f ** 2).sum(), 0.995)])

# ---------- préparation
def norme(x, cible, crete=0.89):
    import pyloudnorm as pn
    y = np.pad(x, (0, max(0, SR // 2 - len(x)))).astype(np.float64)
    try: l = pn.Meter(SR).integrated_loudness(y)
    except Exception: l = db(np.sqrt((x ** 2).mean()))
    x = x * 10 ** ((cible - l) / 20) if np.isfinite(l) else x; p = np.abs(x).max(); return x * crete / p if p > crete else x
def boucle(x, vise=18.0, fondu=1.2):
    """passage le plus régulier, bouclé par un fondu enchaîné à puissance constante"""
    n = int(vise * SR); f = int(fondu * SR); x = x - x.mean()
    if len(x) < n + f: n = len(x) - f - 1
    if n < 3 * SR: f = int(min(0.35, len(x) / SR / 6) * SR); n = len(x) - f - 1
    e = db(rms(x, 4410)); h = n // 4410; F = (n + f) // 4410; best = (1e9, 0)
    for i in range(0, max(1, len(e) - F), 3): w = e[i:i + F]; s = w.std() + 0.35 * (w.max() - np.median(w)) + 0.5 * abs(w[:6].mean() - w[h - 6:h].mean()); best = min(best, (s, i))
    a = best[1] * 4410; y = x[a:a + n + f].copy(); t = np.linspace(0, np.pi / 2, f); z = y[:n].copy(); z[:f] = y[:f] * np.sin(t) + y[n:n + f] * np.cos(t); return z
def coup(x, avant=0.004, queue=-52):
    e = db(rms(x)); m = e.max(); on = np.where(e > m - 26)[0]
    if not len(on): return x
    a = max(0, on[0] * 441 - int(avant * SR)); fin = np.where(e > m + queue)[0][-1] * 441 + 441 * 3; y = x[a:min(len(x), fin)].copy(); k = min(len(y) // 4, int(0.02 * SR)); y[-k:] *= np.linspace(1, 0, k); y[:44] *= np.linspace(0, 1, min(44, len(y))); return y
def pas(x, n=10):
    """un fichier de marche -> pas séparés, les plus propres et les plus semblables entre eux"""
    o = librosa.onset.onset_detect(y=x, sr=SR, units='samples', backtrack=True, delta=0.09, wait=int(0.2 * SR / 512)); R = []
    for i, a in enumerate(o):
        b = o[i + 1] if i + 1 < len(o) else len(x); y = x[a:min(b, a + int(0.42 * SR))]
        if len(y) < 0.09 * SR: continue
        e = db(rms(y)); R.append((float(e.max()), float(e.max() - np.median(e[-6:])), y))
    if not R: return []
    m = np.median([r[0] for r in R]); R = sorted((r for r in R if abs(r[0] - m) < 7), key=lambda r: abs(r[0] - m) - 0.25 * r[1])[:n]; T = []
    for _, _, y in R: k = min(len(y) // 2, int(0.05 * SR)); y = y.copy(); y[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)); y[:30] *= np.linspace(0, 1, 30); T.append(y)
    return T
def trie(L, C):
    os.makedirs('/tmp/fsd', exist_ok=True); os.makedirs(f'{S}/brut', exist_ok=True); os.makedirs(f'{S}/fini', exist_ok=True); K = json.load(open('tools/son/bruits/candidats.json')); c = Clap(); neg = c.texte(CONTRE); R = {}; t0 = time.time(); fin = t0 + 60 * L.get('minutes', 36); vus = {}
    for nom in L['sons']:
        if time.time() > fin: print('temps écoulé avant', nom); break
        b = TOUT[nom]; q = c.texte([b['q']])[0]; T = []
        with cf.ThreadPoolExecutor(12) as ex: X = list(ex.map(tire, K.get(nom, [])))
        for k, x in zip(K.get(nom, []), X):
            if x is None or not (b['d'][0] * 0.8 <= len(x) / SR <= 31): continue
            if k['id'] not in vus: vus[k['id']] = c.son(x)
            e = vus[k['id']]; s = float(e @ q); m = float((neg @ e).max()); Q = qualite(x); a = aigu(x); n = s - 0.45 * max(0, m - 0.18) + 0.012 * min(k['p'], 5) - (0.05 if a < 7000 else 0) - 0.02 * min(Q['sature'], 3) - (0.04 if Q['haut'] - Q['fond'] < 12 and not b['b'] else 0) + (0.015 if k['lic'] == 'CC0' else 0); T.append((n, k, x, dict(s=round(s, 3), contre=round(m, 3), aigu=round(a), **Q)))
        T.sort(key=lambda r: -r[0]); par = {}; G = []
        for r in T:                                                         # deux fichiers au plus du même auteur, pour varier
            if par.get(r[1]['par'], 0) >= 2: continue
            par[r[1]['par']] = par.get(r[1]['par'], 0) + 1; G.append(r)
            if len(G) >= b['n'] + 2: break
        R[nom] = []
        for i, (n, k, x, Q) in enumerate(G):
            x = x - x.mean(); f = f'{nom}_{i}'; info = dict(k, note=round(n, 3), rang=i, **Q)
            if nom.startswith('pas_'):
                P = pas(x); info['pas'] = len(P)
                if len(P) >= 4: y = np.concatenate([np.pad(norme(p, -23), (0, max(0, int(0.45 * SR) - len(p))))[:int(0.45 * SR)] for p in P]); sf.write(f'{S}/fini/{f}.flac', y, SR, subtype='PCM_16')
            else: y = norme(boucle(x), -23) if b['b'] else norme(coup(x), -17); sf.write(f'{S}/fini/{f}.flac', y, SR, subtype='PCM_16'); info['fini'] = round(len(y) / SR, 2)
            R[nom].append(info)
        print(nom, len(T), 'écoutés ;', ' | '.join(f"{r['note']} {r['titre'][:38]} ({r['par']}, {r['lic']}, {r['duree']} s)" for r in R[nom][:4]), flush=True); json.dump(R, open(f"{S}/sons_{L['n']}.json", 'w'), ensure_ascii=False, indent=0)
